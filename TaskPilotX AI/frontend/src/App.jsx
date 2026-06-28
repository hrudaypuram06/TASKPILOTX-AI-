import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, Calendar as CalendarIcon, CheckCircle2, Clock, Plus, Trash2, 
  LayoutDashboard, Settings, Bot, Bell, Target, TrendingUp, Send, X, Mic, MicOff, 
  RefreshCw, AlertTriangle, Timer, Play, Pause, ChevronLeft, ChevronRight, Zap, Key
} from 'lucide-react';
import axios from 'axios';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, Tooltip } from 'recharts';

function App() {
  const [appState, setAppState] = useState('auth'); 
  const [authMode, setAuthMode] = useState('signin');
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [loginForm, setLoginForm] = useState({ email: '', password: '', name: '' });
  const [user, setUser] = useState(null);
  
  const [dbUsers, setDbUsers] = useState([{ email: 'test@taskpilotx.ai', password: 'password', name: 'Tester' }]);
  const [authError, setAuthError] = useState('');

  // NEW: State to hold user API key entered via Settings UI
  const [userApiKey, setUserApiKey] = useState('');
  const [keyStatus, setKeyStatus] = useState(null); // null | 'testing' | 'valid' | 'invalid'
  const [keyError, setKeyError] = useState('');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', deadline: '', estimated_time: '', priority: 'Medium', category: 'General' });
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [selectedRescheduleTask, setSelectedRescheduleTask] = useState("");
  const [alerts, setAlerts] = useState([]);

  const [tasks, setTasks] = useState([
    { id: '1', title: 'Complete AI Assignment & Dashboard', description: 'Due Tomorrow', deadline: '2026-06-29T17:00', priority: 'High', estimated_time: '2 hours', category: 'Study', completed: false },
    { id: '2', title: 'Job Interview', description: 'Frontend role', deadline: new Date(Date.now() + 1000 * 60 * 60).toISOString().slice(0, 16), priority: 'High', estimated_time: '1 hour', category: 'Work', completed: false }
  ]);

  const [scheduleData, setScheduleData] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  
  const [pomodoro, setPomodoro] = useState({ active: false, time: 25 * 60 });
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([{ sender: 'ai', text: 'Hi! I am your proactive AI. Please enter your API Key in the Settings tab, otherwise I will fall back to my built-in mock engine!' }]);
  const [chatInput, setChatInput] = useState('');
  
  const [currentDate, setCurrentDate] = useState(new Date());

  const [habits, setHabits] = useState([
    { id:1, name: 'Read 30 mins', streak: 4, today: false }, 
    { id:2, name: 'Drink 2L Water', streak: 12, today: true },
    { id:3, name: 'Coding Practice', streak: 1, today: false }
  ]);

  const getMockData = () => ({
    productivity_score: 92,
    recommendation: "You have a solid plan. Tackle completing the AI assignment first.",
    deadline_warning: "Warning: Assignment deadline is very close!",
    proactive_reminder: "Your assignment is due in 18 hours. Let's get to work.",
    schedule: [
       {time: "18:00 - 20:00", activity: "Deep focus: Complete AI Assignment", type: "work"},
       {time: "20:15 - 21:45", activity: "Prep for Interview", type: "work"}
    ],
    context_reminders: ["You have 3 free hours, prioritize coding!"]
  });

  const deadlineSound = useRef(new Audio('https://actions.google.com/sounds/v1/alarms/digital_watch_alarm_long.ogg'));

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      tasks.forEach(t => {
        if(!t.completed) {
          const deadline = new Date(t.deadline);
          const diffMs = deadline - now;
          if (diffMs > 0 && diffMs <= 60 * 60 * 1000 && diffMs > 59 * 60 * 1000) {
            deadlineSound.current.play().catch(e=>console.log(e));
            speakMessage(`Warning. Task ${t.title} is due in 1 hour.`);
            setAlerts(prev => [...prev, `⏳ URGENT: "${t.title}" is due soon!`]);
          }
        }
      });
    }, 60000); 
    return () => clearInterval(interval);
  }, [tasks]);

  useEffect(() => {
    let interval;
    if(pomodoro.active && pomodoro.time > 0) interval = setInterval(() => setPomodoro(p => ({...p, time: p.time - 1})), 1000);
    return () => clearInterval(interval);
  }, [pomodoro.active, pomodoro.time]);

  useEffect(() => {
    if(appState === 'loading_dash') setTimeout(() => setAppState('app'), 3000);
  }, [appState]);

  const formatTime = (secs) => `${Math.floor(secs/60).toString().padStart(2,'0')}:${(secs%60).toString().padStart(2,'0')}`;
  const togglePomodoro = () => setPomodoro(p => ({...p, active: !p.active, time: (p.time===0 ? 25*60 : p.time)}));

  const speakMessage = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  };

  const handleAuth = (e) => {
    e.preventDefault();
    setAuthError('');
    if(authMode === 'signup') {
      const exists = dbUsers.find(u => u.email === loginForm.email);
      if(exists) { setAuthError('Account with this email already exists!'); return; }
      setDbUsers([...dbUsers, { ...loginForm }]);
      setUser({ name: loginForm.name, email: loginForm.email });
    } else {
      const found = dbUsers.find(u => u.email === loginForm.email && u.password === loginForm.password);
      if(!found) { setAuthError('Invalid email or password!'); return; }
      setUser({ name: found.name, email: found.email });
    }
    setAppState('loading_dash');
  };

  const getAIPriorities = async () => {
    setLoadingAI(true);
    try {
      const { data } = await axios.post('/api/prioritize', { 
         tasks, 
         user_availability: "17:00 - 23:00",
         api_key: userApiKey // SEND API KEY OVER
      });
      setScheduleData(data);
      if(data.proactive_reminder) speakMessage(data.proactive_reminder);
    } catch {
      setScheduleData(getMockData());
      speakMessage(getMockData().proactive_reminder);
    }
    setLoadingAI(false);
  };

  const getAIReschedule = async () => {
    setRescheduling(true);
    const targetedTask = tasks.find(t => t.id === selectedRescheduleTask)?.title || "General Tasks";
    try { 
       const { data } = await axios.post('/api/reschedule', { 
           tasks, 
           user_availability: "17:00 - 23:00",
           api_key: userApiKey,
           reason: rescheduleReason,
           target_task: targetedTask
       }); 
       setScheduleData(data);
    } 
    catch(e) {
       setScheduleData(getMockData());
    }
    speakMessage("I have broken down your ignored tasks and rescheduled them for you.");
    setRescheduling(false);
  };

  const handleVoice = () => {
    if (!('webkitSpeechRecognition' in window)) return;
    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = 'en-US';
    recognition.onstart = () => setListening(true);
    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      setListening(false);
      setMessages(p => [...p, { sender: 'user', text: transcript }]);
      setActiveTab('assistant');
      try {
        const { data } = await axios.post('/api/voice', { message: transcript, api_key: userApiKey });
        setMessages(p => [...p, { sender: 'ai', text: data.response }]);
        speakMessage(data.response);
      } catch {
        setMessages(p => [...p, { sender: 'ai', text: "I heard you, executing fallback logic!" }]);
        speakMessage("I heard you, executing fallback logic!");
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.start();
  };
  
  const sendMessage = async (e) => {
    e.preventDefault(); if(!chatInput.trim()) return;
    const msg = chatInput; setChatInput('');
    setMessages(p=>[...p,{sender:'user',text:msg}]);
    try {
      const {data} = await axios.post('/api/chat', {message: msg, api_key: userApiKey});
      setMessages(p=>[...p,{sender:'ai',text:data.response}]);
    } catch {
      setMessages(p=>[...p,{sender:'ai',text:"Fallback: I am ready to assist you!"}]);
    }
  };

  const renderCalendar = () => {
    const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
    const blanks = Array.from({ length: firstDay }).map((_, i) => <div key={`b-${i}`} className="p-2 border-b border-white"/>);
    
    const daysOut = Array.from({ length: daysInMonth }).map((_, i) => {
      const d = i + 1;
      const isToday = d === new Date().getDate() && currentDate.getMonth() === new Date().getMonth();
      const hasTask = tasks.some(t => new Date(t.deadline).getDate() === d && new Date(t.deadline).getMonth() === currentDate.getMonth());
      return (
        <div key={d} className={`p-3 text-center border-b border-slate-100 flex flex-col items-center justify-center  ${isToday ? 'bg-indigo-50 text-indigo-700 font-bold rounded-xl' : 'text-slate-700'} `}>
          <span className="text-lg">{d}</span>
          {hasTask && <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1 animate-pulse"></div>}
        </div>
      );
    });

    return (
      <div className="bg-white rounded-3xl shadow-lg border border-slate-200 overflow-hidden w-full max-w-sm mx-auto h-fit mt-8">
        <div className="bg-gradient-to-r from-slate-900 to-indigo-900 text-white p-4 flex justify-between items-center rounded-t-3xl">
           <button onClick={()=>setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth()-1, 1))}><ChevronLeft/></button>
           <h3 className="font-bold text-lg">{currentDate.toLocaleString('default', { month: 'long' })} {currentDate.getFullYear()}</h3>
           <button onClick={()=>setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth()+1, 1))}><ChevronRight/></button>
        </div>
        <div className="grid grid-cols-7 bg-slate-50 border-b p-2 font-semibold text-xs text-slate-400 text-center uppercase">
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(w=><div key={w}>{w}</div>)}
        </div>
        <div className="grid grid-cols-7 pb-4">{blanks}{daysOut}</div>
      </div>
    );
  };

  if (appState === 'auth') {
    return (
      <div className="flex h-screen bg-slate-900 justify-center items-center p-4">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-md border-t-8 border-indigo-600 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><Sparkles className="w-32 h-32 text-indigo-900" /></div>
          
          <h2 className="text-3xl font-black mb-2 text-slate-900">TaskPilotX <span className="text-indigo-600">AI</span></h2>
          <p className="text-slate-500 font-medium mb-6">{authMode === 'signin' ? 'Sign in to access your intelligence dashboard.' : 'Register a new AI assistant account.'}</p>
          
          {authError && <motion.div initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 font-bold text-sm flex gap-2"><AlertTriangle className="w-5 h-5"/>{authError}</motion.div>}

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'signup' && <input type="text" placeholder="Full Name" required value={loginForm.name} onChange={e=>setLoginForm({...loginForm, name: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl" />}
            <input type="email" placeholder="Email Address" required value={loginForm.email} onChange={e=>setLoginForm({...loginForm, email: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="password" placeholder="Password" required value={loginForm.password} onChange={e=>setLoginForm({...loginForm, password: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" className="w-full p-4 bg-indigo-600 text-white rounded-xl font-bold text-lg hover:shadow-lg hover:bg-indigo-700 transition">
              {authMode === 'signin' ? 'Launch Dashboard' : 'Create Account'}
            </button>
          </form>
          <div className="mt-6 text-center">
             <button onClick={() => {setAuthMode(authMode==='signin'?'signup':'signin'); setAuthError('');}} className="font-bold text-slate-400 hover:text-indigo-600 transition">
                {authMode === 'signin' ? "Need an account? Sign Up" : "Have an account? Sign In"}
             </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (appState === 'loading_dash') {
    return (
      <div className="flex h-screen bg-slate-900 justify-center items-center flex-col text-white">
        <motion.div animate={{ rotate: 360, scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
          <Sparkles className="w-20 h-20 text-indigo-500 mb-6" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
          Generating Workspace...
        </motion.h1>
      </div>
    );
  }

  const menuItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'planner', icon: CalendarIcon, label: 'AI Planner' },
    { id: 'rescheduler', icon: RefreshCw, label: 'AI Rescheduler' },
    { id: 'assistant', icon: Bot, label: 'AI Chatbot' },
    { id: 'analytics', icon: TrendingUp, label: 'Analytics' },
    { id: 'habits', icon: Target, label: 'Goal Tracker' },
    { id: 'focus', icon: Timer, label: 'Focus Timer' },
    { id: 'settings', icon: Settings, label: 'API Settings' } // NEW
  ];

  return (
    <div className="flex h-screen bg-[#f1f5f9] text-slate-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <nav className="hidden lg:flex w-72 bg-white border-r border-slate-200 p-6 flex-col justify-start z-40 overflow-y-auto">
        <div className="flex items-center gap-3 mb-8 text-indigo-600 px-4">
          <Sparkles className="w-8 h-8" />
          <h1 className="text-2xl font-black">TaskPilotX AI</h1>
        </div>
        <div className="space-y-1">
          {menuItems.map(item => (
            <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all ${activeTab === item.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100'}`}>
              <item.icon className="w-5 h-5" /> <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <main className="flex-1 p-4 md:p-8 overflow-y-auto w-full pb-24 lg:pb-8">
        
        <header className="flex justify-between items-center mb-8 bg-white p-5 rounded-3xl shadow-sm border border-slate-100">
          <div>
              <h2 className="text-2xl font-black">Welcome back, {user?.name}!</h2>
              <p className="text-slate-500 font-medium">Your AI Secretary is online.</p>
          </div>
          <div className="flex gap-4">
             <button onClick={()=>setActiveTab('settings')} className="bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 p-4 rounded-2xl transition shadow-sm font-bold flex items-center gap-2">
                <Key className="w-5 h-5"/>
             </button>
             <button onClick={handleVoice} className={`p-4 rounded-2xl shadow-xl text-white transition ${listening?'bg-red-500 animate-pulse':'bg-gradient-to-r from-purple-500 to-indigo-600'}`}>
               {listening ? <Mic className="w-6 h-6"/> : <MicOff className="w-6 h-6"/>}
             </button>
          </div>
        </header>

        {/* Floating Notifications */}
        <div className="fixed top-4 right-4 z-50 space-y-2">
          <AnimatePresence>
            {alerts.map((alert, i) => (
              <motion.div key={i} initial={{opacity:0, x:50}} animate={{opacity:1, x:0}} exit={{opacity:0, x:50}} className="bg-red-500 text-white font-bold p-4 rounded-2xl shadow-2xl flex items-center gap-3">
                 <AlertTriangle className="w-6 h-6"/> {alert}
                 <button onClick={() => setAlerts(alerts.filter((_, idx)=>idx!==i))} className="ml-4 hover:opacity-70"><X className="w-5 h-5"/></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

         {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="grid lg:grid-cols-3 gap-6">
                 <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border p-8 space-y-4">
                     <div className="flex justify-between items-center mb-6">
                        <h3 className="font-black text-2xl flex items-center gap-2"><Clock className="text-indigo-500"/> Project Backlog</h3>
                        <button onClick={()=>setShowTaskForm(!showTaskForm)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition">
                           <Plus className="w-5 h-5"/> New Task
                        </button>
                     </div>
                     <AnimatePresence>
                     {showTaskForm && (
                        <motion.form initial={{height:0, opacity:0}} animate={{height:'auto', opacity:1}} exit={{height:0, opacity:0}} className="bg-slate-50 p-6 rounded-2xl border-2 border-indigo-100 space-y-4 mb-6 overflow-hidden" onSubmit={e=>{
                            e.preventDefault();
                            setTasks([...tasks, { ...newTask, id: Date.now().toString(), completed: false }]);
                            setShowTaskForm(false);
                            setNewTask({ title: '', deadline: '', estimated_time: '', priority: 'Medium', category: 'General' });
                        }}>
                           <input placeholder="Task Name" required className="w-full p-3 rounded-xl border border-slate-200" value={newTask.title} onChange={e=>setNewTask({...newTask, title:e.target.value})} />
                           <div className="grid grid-cols-2 gap-4">
                              <input type="datetime-local" required className="w-full p-3 rounded-xl border border-slate-200" value={newTask.deadline} onChange={e=>setNewTask({...newTask, deadline:e.target.value})} />
                              <input placeholder="Estimated Time (e.g. 2 hours)" required className="w-full p-3 rounded-xl border border-slate-200" value={newTask.estimated_time} onChange={e=>setNewTask({...newTask, estimated_time:e.target.value})} />
                           </div>
                           <select className="w-full p-3 rounded-xl border border-slate-200" value={newTask.priority} onChange={e=>setNewTask({...newTask, priority:e.target.value})}>
                              <option>High</option><option>Medium</option><option>Low</option>
                           </select>
                           <button className="w-full bg-emerald-500 text-white font-bold p-3 rounded-xl hover:bg-emerald-600">Save Task</button>
                        </motion.form>
                     )}
                     </AnimatePresence>
                    {tasks.map(t => (
                      <div key={t.id} className={`p-4 rounded-3xl border-2 flex items-center gap-4 transition ${t.completed?'border-slate-100 bg-slate-50':'bg-white hover:border-indigo-200'}`}>
                        <button onClick={()=>setTasks(tasks.map(x=>x.id===t.id?{...x,completed:!x.completed}:x))} className={`shrink-0 w-8 h-8 rounded-xl border-2 flex items-center justify-center ${t.completed?'bg-emerald-500 border-emerald-500':'border-slate-300 bg-white'}`}>
                          {t.completed && <CheckCircle2 className="w-6 h-6 text-white"/>}
                        </button>
                        <div className={`flex-1 ${t.completed?'opacity-50 line-through':''}`}>
                          <h4 className="font-bold text-lg">{t.title}</h4>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                           <span className={`text-xs font-bold px-3 py-1.5 rounded-xl ${t.priority==='High'?'bg-red-100 text-red-700':'bg-amber-100 text-amber-700'}`}>{t.priority}</span>
                        </div>
                      </div>
                    ))}
                 </div>
                 <div className="space-y-6">
                   <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-3xl shadow-xl p-8 border-4 border-indigo-500/20">
                     <h3 className="font-black text-lg mb-2 text-indigo-200">Completed</h3>
                     <div className="text-7xl font-black">{tasks.filter(t=>t.completed).length} <span className="text-3xl text-slate-500">/ {tasks.length}</span></div>
                   </div>
                   {renderCalendar()}
                 </div>
           </motion.div>
        )}

        {/* AI Planner Tab */}
        {activeTab === 'planner' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto space-y-6">
              <div className="text-center bg-white p-8 rounded-3xl shadow-sm border">
                 <Sparkles className="w-16 h-16 text-indigo-500 mx-auto mb-4"/>
                 <h2 className="text-4xl font-black mb-2">AI Planner Generator</h2>
                 <p className="text-slate-500 font-medium mb-6">Connects to Google Gemini API to build your smart day.</p>
                 <button onClick={getAIPriorities} className="bg-indigo-600 text-white rounded-2xl px-8 py-4 font-bold text-lg shadow-xl hover:scale-105 transition flex items-center gap-2 mx-auto">
                    {loadingAI ? <RefreshCw className="animate-spin w-6 h-6"/> : <Zap className="w-6 h-6"/> } Generate Daily Plan
                 </button>
              </div>
              {scheduleData && (
                <div className="bg-slate-900 p-8 rounded-3xl text-white shadow-2xl mt-6">
                   <h3 className="font-bold text-2xl mb-6 flex gap-2"><CalendarIcon/> Your AI Schedule Details</h3>
                   <div className="space-y-4">
                     {scheduleData.schedule.map((s,i)=>(
                       <div key={i} className="flex gap-4">
                         <div className="w-16 text-right font-bold text-indigo-400 mt-1 shrink-0">{s.time}</div>
                         <div className="bg-white/10 p-4 rounded-xl border border-white/10 w-full font-medium text-lg text-white">
                            {s.activity}
                         </div>
                       </div>
                     ))}
                   </div>
                </div>
              )}
           </motion.div>
        )}

        {/* AI Rescheduler Tab */}
        {activeTab === 'rescheduler' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto space-y-6">
              <div className="text-center bg-white p-8 rounded-3xl shadow-sm border">
                 <RefreshCw className="w-16 h-16 text-amber-500 mx-auto mb-4"/>
                 <h2 className="text-4xl font-black mb-2">AI Rescheduler</h2>
                 <p className="text-slate-500 font-medium mb-6">Tell the AI what changed in your plan, and it will adapt dynamically.</p>
                 
                 <select value={selectedRescheduleTask} onChange={e=>setSelectedRescheduleTask(e.target.value)} className="w-full max-w-lg mx-auto block mb-4 p-4 rounded-xl border-2 border-amber-200 outline-none focus:border-amber-500 bg-white">
                    <option value="">-- Select a task to postpone/edit (Optional) --</option>
                    {tasks.filter(t=>!t.completed).map(t=>(
                       <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                 </select>

                 <input type="text" placeholder="I'm busy from 2-4 PM..." value={rescheduleReason} onChange={e=>setRescheduleReason(e.target.value)} className="w-full max-w-lg mx-auto block mb-6 p-4 rounded-xl border-2 border-amber-200 outline-none focus:border-amber-500" />
                 <button onClick={getAIReschedule} className="bg-amber-500 text-white rounded-2xl px-8 py-4 font-bold text-lg shadow-xl hover:scale-105 transition flex mx-auto gap-2">
                    {rescheduling ? <RefreshCw className="animate-spin w-6 h-6"/> : <RefreshCw className="w-6 h-6"/> } Reschedule Now
                 </button>
              </div>
              {scheduleData && (
                <div className="bg-amber-50 p-6 rounded-3xl text-left border border-amber-200 shadow-sm mt-6">
                   <h3 className="font-bold text-xl text-amber-900 mb-4">Shuffled Agenda</h3>
                   <div className="space-y-3">
                     {scheduleData.schedule.map((s,i)=>(
                        <div key={i} className="bg-white p-4 rounded-xl shadow-sm border border-amber-100 flex gap-4 items-center">
                           <div className="shrink-0 text-amber-600 font-bold px-3 py-1 bg-amber-50 rounded-lg">{s.time}</div>
                           <div className="font-bold text-slate-700">{s.activity}</div>
                        </div>
                     ))}
                   </div>
                </div>
              )}
           </motion.div>
        )}

        {/* AI Chatbot Tab */}
        {activeTab === 'assistant' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto flex flex-col h-[75vh]">
              <div className="bg-indigo-600 text-white p-6 rounded-t-3xl text-center">
                 <h2 className="text-3xl font-black flex justify-center items-center gap-2"><Bot className="w-8 h-8"/> AI Chatbot Agent</h2>
                 <p className="text-indigo-200 font-medium mt-1">Speak via Voice icon or Type below (Gemini API)</p>
              </div>
              <div className="flex-1 bg-white border-x border-slate-200 p-6 overflow-y-auto space-y-4">
                 {messages.map((m,i)=>(
                    <div key={i} className={`flex ${m.sender==='ai'?'justify-start':'justify-end'}`}>
                       <div className={`p-4 rounded-3xl shadow-sm font-medium ${m.sender==='ai'?'bg-slate-100 text-slate-700 rounded-tl-sm':'bg-indigo-600 text-white rounded-tr-sm'}`}>
                         {m.text}
                       </div>
                    </div>
                 ))}
              </div>
              <form onSubmit={sendMessage} className="p-4 bg-white border border-slate-200 rounded-b-3xl flex gap-4">
                 <input type="text" placeholder="Explain your day to Gemini..." value={chatInput} onChange={e=>setChatInput(e.target.value)} className="flex-1 bg-slate-100 rounded-2xl px-6 outline-none font-bold" />
                 <button type="submit" className="bg-indigo-600 text-white p-4 rounded-2xl hover:scale-105"><Send className="w-6 h-6"/></button>
              </form>
           </motion.div>
        )}

        {/* API Settings Tab */}
        {activeTab === 'settings' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto">
             <div className="bg-white p-12 rounded-3xl shadow-sm border flex flex-col items-center">
                 <Key className="w-20 h-20 text-indigo-500 mb-6"/>
                 <h2 className="text-4xl font-black text-slate-800 mb-2">API Configuration</h2>
                 <p className="text-slate-500 font-medium mb-8 text-center">Inject your Google Gemini API key to activate intelligent AI modules.</p>
                 
                 <div className="w-full max-w-xl space-y-6">
                    <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl text-sm text-indigo-800 font-medium">
                       <p className="mb-1"><strong>How to get a key:</strong></p>
                       <p>1. Go to <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline font-bold">aistudio.google.com/apikey</a></p>
                       <p>2. Click "Create API Key" and copy it</p>
                       <p>3. Paste it below — it should start with <code className="bg-indigo-100 px-1 rounded">AIza...</code></p>
                    </div>

                    <div className="relative">
                        <input 
                           type="text" 
                           value={userApiKey} 
                           onChange={(e) => { setUserApiKey(e.target.value); setKeyStatus(null); setKeyError(''); }} 
                           placeholder="Enter your Gemini Key (AIza...)" 
                           className={`w-full p-6 bg-slate-50 border-2 rounded-2xl font-mono text-center outline-none transition ${
                             keyStatus === 'valid' ? 'border-emerald-400 bg-emerald-50' : 
                             keyStatus === 'invalid' ? 'border-red-400 bg-red-50' : 
                             'border-indigo-200 focus:border-indigo-500'
                           }`}
                        />
                    </div>

                    <button 
                       onClick={async () => {
                          if (!userApiKey.trim()) return;
                          setKeyStatus('testing');
                          setKeyError('');
                          try {
                            const { data } = await axios.post('/api/test-key', { message: 'test', api_key: userApiKey });
                            if (data.valid) {
                              setKeyStatus('valid');
                            } else {
                              setKeyStatus('invalid');
                              setKeyError(data.error || 'Key validation failed');
                            }
                          } catch (err) {
                            setKeyStatus('invalid');
                            setKeyError('Backend server not reachable. Make sure Python backend is running on port 8000.');
                          }
                       }}
                       disabled={!userApiKey.trim() || keyStatus === 'testing'}
                       className={`w-full py-4 rounded-2xl font-bold text-lg transition flex items-center justify-center gap-2 ${
                         !userApiKey.trim() ? 'bg-slate-200 text-slate-400 cursor-not-allowed' :
                         keyStatus === 'testing' ? 'bg-indigo-400 text-white cursor-wait' :
                         'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg hover:shadow-xl'
                       }`}
                    >
                       {keyStatus === 'testing' ? (
                          <><RefreshCw className="w-5 h-5 animate-spin"/> Testing Key...</>
                       ) : (
                          <><Zap className="w-5 h-5"/> Test API Key</>
                       )}
                    </button>

                    {keyStatus === 'valid' && (
                        <motion.div initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} className="bg-emerald-50 text-emerald-700 border border-emerald-200 p-4 rounded-xl flex items-center justify-center font-bold gap-2">
                           <CheckCircle2 className="w-5 h-5"/> ✅ API Key is valid and working! AI modules are now active.
                        </motion.div>
                    )}
                    {keyStatus === 'invalid' && (
                        <motion.div initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} className="bg-red-50 text-red-700 border border-red-200 p-4 rounded-xl font-bold gap-2">
                           <div className="flex items-center gap-2 mb-1"><AlertTriangle className="w-5 h-5"/> ❌ API Key Failed</div>
                           <p className="text-sm font-medium text-red-600">{keyError}</p>
                        </motion.div>
                    )}
                 </div>
             </div>
           </motion.div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto">
             <div className="text-center bg-white p-8 rounded-3xl shadow-sm border mb-6">
               <TrendingUp className="w-12 h-12 text-emerald-500 mx-auto mb-4"/>
               <h2 className="text-3xl font-black">Analytics Core</h2>
             </div>
             <div className="grid md:grid-cols-2 gap-6">
               <div className="bg-white p-8 shadow-sm border rounded-3xl text-center">
                  <h3 className="font-bold mb-4 text-slate-700 text-lg">Task Categories</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer><PieChart><Pie data={[{name:'Study', value:tasks.filter(t=>t.category==='Study').length || 1}, {name:'Work', value:tasks.filter(t=>t.category==='Work').length || 1}]} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" stroke="none"><Cell fill="#6366f1"/><Cell fill="#10b981"/></Pie></PieChart></ResponsiveContainer>
                  </div>
               </div>
               <div className="bg-gradient-to-br from-slate-900 to-indigo-950 p-8 shadow-xl rounded-3xl text-white text-center flex flex-col justify-center">
                  <h3 className="font-black text-xl mb-4">Productivity Score</h3>
                  <div className="text-8xl font-black bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-400">{scheduleData?.productivity_score || 88}</div>
               </div>
             </div>
           </motion.div>
        )}

        {/* Habit Tracker */}
        {activeTab === 'habits' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-4xl mx-auto">
               <div className="text-center bg-white p-8 rounded-3xl shadow-sm border mb-6">
                  <Target className="w-12 h-12 text-rose-500 mx-auto mb-4"/>
                  <h2 className="text-3xl font-black">Habit Tracker</h2>
               </div>
               <div className="grid md:grid-cols-2 gap-6">
                  {habits.map(h => (
                     <div key={h.id} className={`p-8 rounded-[2rem] border-2 text-center transition-all ${h.today?'bg-emerald-500 border-emerald-400 text-white':'bg-white border-slate-100'}`}>
                        <h3 className="font-black text-2xl">{h.name}</h3>
                        <p className="font-bold mt-2 mb-6 text-lg">🔥 {h.streak} Streak</p>
                        <button onClick={()=>setHabits(habits.map(x=>x.id===h.id?{...x,today:!x.today, streak: !x.today?x.streak+1 : x.streak-1}:x))} className={`w-20 h-20 rounded-full mx-auto flex justify-center items-center shadow-lg ${h.today?'bg-white text-emerald-500':'bg-slate-100 text-slate-300'}`}>
                           <CheckCircle2 className="w-10 h-10"/>
                        </button>
                     </div>
                  ))}
               </div>
           </motion.div>
        )}

        {/* Focus Timer */}
        {activeTab === 'focus' && (
           <motion.div initial={{opacity:0}} animate={{opacity:1}} className="max-w-xl mx-auto text-center bg-white p-12 rounded-[3.5rem] shadow-xl border flex flex-col items-center">
               <Timer className="w-24 h-24 text-indigo-500 mb-6"/>
               <h2 className="text-4xl font-black text-slate-800 mb-8">Focus Timer</h2>
               <div className="text-9xl font-black text-slate-900 bg-slate-50 p-8 rounded-[3rem] w-full mb-10 tracking-widest border">
                  {formatTime(pomodoro.time)}
               </div>
               <button onClick={togglePomodoro} className={`w-full py-8 rounded-[2rem] font-black text-3xl text-white flex justify-center items-center gap-4 ${pomodoro.active ? 'bg-amber-500' : 'bg-indigo-600'}`}>
                   {pomodoro.active ? <Pause className="w-10 h-10"/> : <Play className="w-10 h-10"/>} {pomodoro.active ? 'Pause' : 'Start'}
               </button>
           </motion.div>
        )}
        
      </main>
    </div>
  );
}

export default App;
