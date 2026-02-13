'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Send, 
  ArrowLeft, 
  Loader2,
  User,
  Settings,
  LogOut,
  Sparkles,
  Users,
  MessageCircle,
  Settings as SettingsIcon,
  Trash2,
  Clock,
  Plus,
  X,
  ChevronDown,
  ChevronRight,
  Folder,
  FileText,
  Play,
  User as UserIcon,
  HelpCircle,
  Shield,
  File,
  Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { apiClient } from '@/lib/api';
import { useAuthStore, usePersonaStore } from '@/store';
import { cn } from '@/lib/utils';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatSession {
  id: string;
  title: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

interface Task {
  id: string;
  persona_id: string;
  type: string;
  status: string;
  progress: number;
  created_at: string;
  updated_at: string;
}

export default function ChatsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { personas, setPersonas, tasks, currentPersona, setCurrentPersona } = usePersonaStore();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(searchParams.get('persona_id'));
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showSessions, setShowSessions] = useState(true);
  const [showJobs, setShowJobs] = useState(true);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize from localStorage - zustand persist handles this automatically
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setInitialized(true);
    }
  }, []);

  // Load personas on mount only if not already loaded
  useEffect(() => {
    if (isAuthenticated && initialized) {
      // Check if we already have personas in store (from persist)
      const storedData = localStorage.getItem('persona-storage');
      if (storedData) {
        try {
          const parsed = JSON.parse(storedData);
          if (parsed.state && parsed.state.personas && parsed.state.personas.length > 0) {
            // We have persisted personas, no need to reload from API
            console.log('Using persisted personas:', parsed.state.personas.length);
            return;
          }
        } catch (e) {
          console.error('Failed to check persisted data:', e);
        }
      }
      // Only load from API if no persisted data
      loadPersonas();
    }
  }, [isAuthenticated, initialized]);

  // Auto-select first persona if none selected
  useEffect(() => {
    if (personas.length > 0 && !selectedPersonaId) {
      const firstPersona = personas[0];
      setSelectedPersonaId(firstPersona.id);
      setCurrentPersona(firstPersona);
    }
  }, [personas, selectedPersonaId, setCurrentPersona]);

  // Load sessions when persona changes
  useEffect(() => {
    if (selectedPersonaId) {
      loadSessions(selectedPersonaId);
    }
  }, [selectedPersonaId]);

  const loadPersonas = async () => {
    try {
      const response = await apiClient.listPersonas();
      if (response.data.data) {
        const personasData = response.data.data as any[];
        setPersonas(personasData);
      }
    } catch (error) {
      console.error('Failed to load personas:', error);
    }
  };

  const loadSessions = async (personaId: string) => {
    try {
      const response = await apiClient.listSessions(personaId);
      if (response.data.data) {
        setSessions(response.data.data as ChatSession[]);
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
      setSessions([]);
    }
  };

  const handleDeletePersona = async (personaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this persona? This action cannot be undone.')) {
      return;
    }
    
    try {
      await apiClient.deletePersona(personaId);
      setPersonas(personas.filter(p => p.id !== personaId));
      if (selectedPersonaId === personaId) {
        setSelectedPersonaId(null);
        setSelectedSessionId(null);
        setMessages([]);
      }
      toast.success('Persona deleted successfully');
    } catch (error) {
      console.error('Failed to delete persona:', error);
      toast.error('Failed to delete persona');
    }
  };

  const handleSelectPersona = (personaId: string) => {
    setSelectedPersonaId(personaId);
    setSelectedSessionId(null);
    setMessages([]);
    const persona = personas.find(p => p.id === personaId);
    if (persona) {
      setCurrentPersona(persona);
    }
  };

  const handleSelectSession = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    setMessages([]);
  };

  const handleCreateSession = async () => {
    if (!selectedPersonaId) return;
    
    try {
      const response = await apiClient.createSession(selectedPersonaId);
      const newSession = response.data.data as ChatSession;
      setSessions([newSession, ...sessions]);
      setSelectedSessionId(newSession.id);
      setMessages([]);
      toast.success('New chat started');
    } catch (error) {
      console.error('Failed to create session:', error);
    }
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this chat session?')) {
      return;
    }
    
    if (!selectedPersonaId) return;
    
    try {
      await apiClient.deleteSession(selectedPersonaId, sessionId);
      setSessions(sessions.filter(s => s.id !== sessionId));
      if (selectedSessionId === sessionId) {
        setSelectedSessionId(null);
        setMessages([]);
      }
      toast.success('Chat session deleted');
    } catch (error) {
      console.error('Failed to delete session:', error);
      toast.error('Failed to delete session');
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !selectedPersonaId || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: input.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await apiClient.sendMessage(selectedPersonaId, selectedSessionId || 'new', { message: input.trim() });
      const responseData = response.data as any;
      
      const assistantMessage: Message = {
        role: 'assistant',
        content: responseData.response,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error('Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/');
  };

  const selectedPersona = personas.find(p => p.id === selectedPersonaId);
  const personaTasks = tasks.filter(t => t.persona_id === selectedPersonaId);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-950">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Please sign in to continue</h1>
          <button onClick={() => router.push('/login')} className="btn-primary">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 flex">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-72 bg-surface-900/50 backdrop-blur-xl border-r border-surface-800/50 p-4 flex flex-col">
        <div className="flex items-center space-x-2 mb-6 px-2">
          <button onClick={() => router.push('/dashboard')} className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold gradient-text">Beyond Life AI</span>
          </button>
        </div>

        <nav className="space-y-2 mb-4">
          <button 
            onClick={() => router.push('/dashboard')}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <Users className="w-5 h-5" />
            <span>Personas</span>
          </button>
          <button 
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl bg-beyond-purple/20 text-white"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Chats</span>
          </button>
          <button 
            onClick={() => router.push('/dashboard/settings')}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <SettingsIcon className="w-5 h-5" />
            <span>Settings</span>
          </button>
        </nav>

        {/* User Tab - Collapsible */}
        <div className="mt-auto pt-4 border-t border-surface-800/50">
          <button 
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <UserIcon className="w-5 h-5" />
            <span>User</span>
            <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>
          
          <AnimatePresence>
            {showUserMenu && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2 mt-2 overflow-hidden"
              >
                {/* User Info */}
                <div className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-surface-800/50">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
                    <span className="text-white font-semibold">
                      {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{user?.name || 'User'}</p>
                    <p className="text-surface-400 text-sm truncate">{user?.email}</p>
                  </div>
                </div>
                
                {/* Menu Options */}
                <button 
                  onClick={() => router.push('/dashboard/settings')}
                  className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  <span>Privacy Policy</span>
                </button>
                <button 
                  className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
                >
                  <File className="w-4 h-4" />
                  <span>Terms of Service</span>
                </button>
                <button 
                  className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Help & Support</span>
                </button>
                <button 
                  className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  <span>Notifications</span>
                </button>
                <button 
                  onClick={handleLogout}
                  className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Personas Section */}
        <div className="flex-1 overflow-y-auto">
          {personas.length > 0 && (
            <div className="mb-4">
              <button
                onClick={() => setShowSessions(!showSessions)}
                className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-surface-400 uppercase tracking-wider hover:text-white transition-colors"
              >
                <span>Your Personas</span>
                {showSessions ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              
              <AnimatePresence>
                {showSessions && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-2 mt-2"
                  >
                    {personas.map((persona) => (
                      <div key={persona.id}>
                        <button
                          onClick={() => handleSelectPersona(persona.id)}
                          className={cn(
                            'w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors group',
                            selectedPersonaId === persona.id
                              ? 'bg-beyond-purple/20 text-white'
                              : 'text-surface-400 hover:text-white hover:bg-surface-800/50'
                          )}
                        >
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center flex-shrink-0">
                            {persona.avatar_url ? (
                              <img src={persona.avatar_url} alt={persona.title} className="w-7 h-7 rounded-lg object-cover" />
                            ) : (
                              <User className="w-4 h-4 text-beyond-purple" />
                            )}
                          </div>
                          <div className="flex-1 text-left">
                            <span className="truncate block">{persona.title}</span>
                          </div>
                          <button
                            onClick={(e) => handleDeletePersona(persona.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/20 text-surface-400 hover:text-red-400 transition-all"
                            title="Delete persona"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </button>
                        
                        {/* Sessions for this persona */}
                        {selectedPersonaId === persona.id && (
                          <div className="ml-4 pl-4 border-l border-surface-700/50 mt-1 space-y-1">
                            <button
                              onClick={handleCreateSession}
                              className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-surface-400 hover:text-white hover:bg-surface-800/30 rounded-lg transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                              <span>New Chat</span>
                            </button>
                            
                            {sessions.map((session) => (
                              <button
                                key={session.id}
                                onClick={() => handleSelectSession(session.id)}
                                className={cn(
                                  'w-full flex items-center space-x-2 px-4 py-2 text-sm rounded-lg transition-colors group',
                                  selectedSessionId === session.id
                                    ? 'bg-beyond-purple/10 text-white'
                                    : 'text-surface-400 hover:text-white hover:bg-surface-800/30'
                                )}
                              >
                                <Folder className="w-4 h-4 flex-shrink-0" />
                                <span className="truncate flex-1 text-left">{session.title}</span>
                                <button
                                  onClick={(e) => handleDeleteSession(session.id, e)}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/20 text-surface-400 hover:text-red-400 transition-all"
                                  title="Delete session"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </button>
                            ))}
                            
                            {sessions.length === 0 && (
                              <p className="px-4 py-2 text-xs text-surface-500">No chat sessions yet</p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Tasks Section */}
          {selectedPersonaId && personaTasks.length > 0 && (
            <div>
              <button
                onClick={() => setShowJobs(!showJobs)}
                className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-surface-400 uppercase tracking-wider hover:text-white transition-colors"
              >
                <span>Tasks</span>
                {showJobs ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              
              <AnimatePresence>
                {showJobs && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-2 mt-2"
                  >
                    {personaTasks.map((task) => (
                      <div
                        key={task.id}
                        className="px-4 py-2 rounded-lg bg-surface-800/30"
                      >
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-beyond-purple" />
                          <span className="text-sm text-white capitalize">{task.type}</span>
                        </div>
                        <div className="mt-1 flex items-center space-x-2">
                          <div className="flex-1 h-1 bg-surface-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-beyond-purple transition-all duration-300"
                              style={{ width: `${task.progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-surface-400">{Math.round(task.progress)}%</span>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </aside>

      {/* Chat Area */}
      <main className="ml-72 flex-1 flex flex-col h-screen">
        {selectedPersona ? (
          <>
            {/* Chat Header */}
            <header className="h-16 border-b border-surface-800/50 flex items-center px-6 bg-surface-900/30">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center">
                  {selectedPersona.avatar_url ? (
                    <img src={selectedPersona.avatar_url} alt={selectedPersona.title} className="w-9 h-9 rounded-xl object-cover" />
                  ) : (
                    <User className="w-5 h-5 text-beyond-purple" />
                  )}
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-white">{selectedPersona.title}</h1>
                  <p className="text-surface-400 text-sm">{selectedPersona.description || 'Your digital companion'}</p>
                </div>
              </div>
              <div className="ml-auto flex items-center space-x-2">
                <button
                  onClick={() => router.push(`/dashboard/chats?persona=${selectedPersona.id}`)}
                  className="p-2 rounded-lg hover:bg-surface-800 text-surface-400 hover:text-white transition-colors"
                  title="Open persona details"
                >
                  <Play className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center max-w-md"
                  >
                    <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center">
                      <MessageCircle className="w-10 h-10 text-beyond-purple" />
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-4">Start a Conversation</h2>
                    <p className="text-surface-400">
                      Say hello to {selectedPersona.title} and start sharing your thoughts and feelings.
                    </p>
                  </motion.div>
                </div>
              ) : (
                <>
                  {messages.map((message, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        'flex items-start space-x-3',
                        message.role === 'user' && 'flex-row-reverse space-x-reverse'
                      )}
                    >
                      <div className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0',
                        message.role === 'assistant' 
                          ? 'bg-gradient-to-br from-beyond-purple to-beyond-pink' 
                          : 'bg-surface-700'
                      )}>
                        {message.role === 'assistant' ? (
                          <Sparkles className="w-4 h-4 text-white" />
                        ) : (
                          <User className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <div className={cn(
                        'max-w-[70%] rounded-2xl px-4 py-3 relative group',
                        message.role === 'assistant'
                          ? 'bg-surface-800 text-white'
                          : 'bg-beyond-purple text-white'
                      )}>
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        <p className="text-xs mt-1 opacity-60">
                          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                  
                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center space-x-3"
                    >
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-surface-800 rounded-2xl px-4 py-3 flex items-center space-x-2">
                        <Loader2 className="w-4 h-4 text-beyond-purple animate-spin" />
                        <span className="text-surface-400 text-sm">Typing...</span>
                      </div>
                    </motion.div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-surface-800/50 bg-surface-900/30">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center space-x-3 bg-surface-800/50 rounded-2xl px-4 py-3 border border-surface-700/50 focus-within:border-beyond-purple/50 transition-colors">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                    placeholder={`Message ${selectedPersona.title}...`}
                    disabled={isLoading}
                    className="flex-1 bg-transparent text-white placeholder-surface-400 focus:outline-none"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className={cn(
                      'p-2 rounded-xl transition-colors',
                      input.trim() && !isLoading
                        ? 'bg-beyond-purple text-white hover:bg-beyond-purple/80'
                        : 'bg-surface-700 text-surface-400 cursor-not-allowed'
                    )}
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-center text-surface-500 text-xs mt-2">
                  Your conversations are private and stored securely
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="h-full flex items-center justify-center">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center">
                <Users className="w-10 h-10 text-beyond-purple" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">No Persona Selected</h2>
              <p className="text-surface-400 mb-6">Select a persona from the sidebar or create a new one</p>
              <button
                onClick={() => router.push('/dashboard')}
                className="btn-primary"
              >
                Go to Personas
              </button>
            </motion.div>
          </div>
        )}
      </main>
    </div>
  );
}
