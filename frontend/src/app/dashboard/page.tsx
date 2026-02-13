'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Sparkles, 
  Plus, 
  Upload, 
  Users, 
  MessageCircle, 
  Settings, 
  LogOut,
  ChevronRight,
  Loader2,
  FileText,
  Trash2,
  Clock,
  Check,
  Play,
  Mic,
  Image,
  User as UserIcon,
  HelpCircle,
  Shield,
  File,
  Bell,
  ChevronDown,
  Mail
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { apiClient } from '@/lib/api';
import { useAuthStore, usePersonaStore, type Persona, type Task } from '@/store';
import { cn } from '@/lib/utils';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, logout, setUser, setLoading } = useAuthStore();
  const { 
    personas, setPersonas, 
    tasks, addTask, 
    removePersona, 
    currentPersona, setCurrentPersona 
  } = usePersonaStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    relation: '',
    purpose: 'memorial' as 'memorial' | 'companion',
  });

  // Restore user session on mount
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (token) {
          const response = await fetch('/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${token}`,
            },
          });
          
          if (response.ok) {
            const data = await response.json();
            if (data.success && data.data?.user) {
              setUser(data.data.user);
              console.log('Session restored for:', data.data.user.email);
            }
          } else {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('auth-storage');
          }
        }
      } catch (error) {
        console.error('Failed to restore session:', error);
      } finally {
        setLoading(false);
        setInitialized(true);
      }
    };
    
    restoreSession();
  }, [setUser, setLoading]);

  // Load personas from API on mount only if not already loaded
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
    } else if (!isAuthenticated && initialized) {
      // User not authenticated, redirect to login after a brief delay
      console.log('User not authenticated, redirecting to login...');
    }
  }, [isAuthenticated, initialized]);

  const loadPersonas = async () => {
    try {
      const response = await apiClient.listPersonas();
      console.log('API Response:', response);
      if (response.data && response.data.data) {
        const personasData = response.data.data as any[];
        console.log('Loaded personas:', personasData.length);
        // Preserve existing tasks by merging - only update personas, don't touch tasks
        setPersonas(personasData);
      } else {
        console.log('No personas data in response');
      }
    } catch (error: any) {
      console.error('Failed to load personas:', error);
      if (error.response?.status === 401) {
        // Token expired, redirect to login
        handleLogout();
      } else {
        toast.error('Failed to load personas');
      }
    }
  };

  const handleLogout = () => {
    logout();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/');
  };

  const handleCreatePersona = async (e?: React.FormEvent) => {
    // If e is provided (form submit), prevent default
    if (e) {
      e.preventDefault();
      if (!formData.title || !formData.relation) {
        toast.error('Please fill in all required fields');
        return;
      }
    }
    
    setIsLoading(true);
    
    try {
      // Use form data if provided, otherwise create a default persona
      const personaData = e ? formData : { 
        title: 'My Persona', 
        description: '', 
        relation: 'Family', 
        purpose: 'memorial' 
      };
      
      const response = await apiClient.createPersona(personaData);
      const newPersona = response.data.data as Persona;
      
      // Add to local store
      setPersonas([...personas, newPersona]);
      setCurrentPersona(newPersona);
      
      // Create sample tasks for the persona
      const sampleTasks: Task[] = [
        {
          id: `task-${Date.now()}-1`,
          persona_id: newPersona.id,
          type: 'Upload Memories',
          status: 'pending',
          progress: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: `task-${Date.now()}-2`,
          persona_id: newPersona.id,
          type: 'Voice Recording',
          status: 'pending',
          progress: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: `task-${Date.now()}-3`,
          persona_id: newPersona.id,
          type: 'Avatar Generation',
          status: 'pending',
          progress: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      
      sampleTasks.forEach(task => addTask(task));
      
      toast.success('Persona created successfully!');
      
      // Close modal if opened via form
      if (e) {
        setShowCreateModal(false);
        setFormData({
          title: '',
          description: '',
          relation: '',
          purpose: 'memorial',
        });
      }
      
      // Navigate to the new persona's chat page
      router.push(`/dashboard/chats?persona=${newPersona.id}`);
    } catch (error) {
      console.error('Failed to create persona:', error);
      toast.error('Failed to create persona. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePersona = async (personaId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this persona? This action cannot be undone.')) {
      return;
    }
    
    try {
      await apiClient.deletePersona(personaId);
      removePersona(personaId);
      toast.success('Persona deleted successfully');
      
      // If the deleted persona was the current persona, clear it
      if (currentPersona?.id === personaId) {
        setCurrentPersona(null);
      }
    } catch (error) {
      console.error('Failed to delete persona:', error);
      toast.error('Failed to delete persona');
    }
  };

  const getTasksForPersona = (personaId: string) => {
    return tasks.filter(task => task.persona_id === personaId);
  };

  const getTaskIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'upload memories':
      case 'memories':
        return FileText;
      case 'voice recording':
      case 'voice':
        return Mic;
      case 'avatar generation':
      case 'avatar':
        return Image;
      default:
        return Clock;
    }
  };

  if (!initialized) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-beyond-purple animate-spin mx-auto mb-4" />
          <p className="text-surface-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 flex">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-surface-900/50 backdrop-blur-xl border-r border-surface-800/50 p-4">
        <div className="flex items-center space-x-2 mb-8 px-2">
          <Link href="/dashboard" className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold gradient-text">Beyond Life AI</span>
          </Link>
        </div>

        <button 
          onClick={() => handleCreatePersona()}
          className="w-full btn-primary flex items-center justify-center space-x-2 mb-6"
        >
          <Plus className="w-5 h-5" />
          <span>Create Persona</span>
        </button>

        <nav className="space-y-2">
          <button 
            onClick={() => router.push('/dashboard')}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl bg-beyond-purple/20 text-white"
          >
            <Users className="w-5 h-5" />
            <span>Personas</span>
          </button>
          <button 
            onClick={() => router.push('/dashboard/chats')}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Chats</span>
          </button>
        </nav>

        {/* Personas in Sidebar */}
        {personas.length > 0 && (
          <div className="mt-6 pt-6 border-t border-surface-800/50">
            <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3 px-4">
              Your Personas
            </h3>
            <div className="space-y-2">
              {personas.slice(0, 5).map((persona) => (
                <Link
                  key={persona.id}
                  href={`/dashboard/chats?persona=${persona.id}`}
                  className="flex items-center space-x-3 px-4 py-2 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center flex-shrink-0">
                    {persona.avatar_url ? (
                      <img src={persona.avatar_url} alt={persona.title} className="w-7 h-7 rounded-lg object-cover" />
                    ) : (
                      <Users className="w-4 h-4 text-beyond-purple" />
                    )}
                  </div>
                  <span className="truncate text-sm">{persona.title}</span>
                </Link>
              ))}
              {personas.length > 5 && (
                <Link
                  href="/dashboard"
                  className="flex items-center space-x-3 px-4 py-2 text-surface-500 hover:text-white transition-colors"
                >
                  <span className="text-sm">+ {personas.length - 5} more</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white">Your Personas</h1>
              <p className="text-surface-400 mt-1">Create and manage your digital personas</p>
            </div>
            <button 
              onClick={() => handleCreatePersona()}
              className="btn-primary flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>Create Persona</span>
            </button>
          </div>

          {/* Personas List */}
          {personas.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card-hover p-8 text-center"
            >
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center">
                <Users className="w-10 h-10 text-beyond-purple" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">Create Your First Persona</h2>
              <p className="text-surface-400 mb-8 max-w-md mx-auto">
                Start by creating a persona for your loved one. Upload memories, photos, and voice messages to build their digital representation.
              </p>
              <button 
                onClick={() => handleCreatePersona()}
                className="btn-primary text-lg px-8 py-4"
              >
                <Upload className="w-5 h-5 mr-2" />
                Create Your Persona
              </button>
            </motion.div>
          ) : (
            <div className="space-y-6">
              {personas.map((persona) => {
                const personaTasks = getTasksForPersona(persona.id);
                const completedTasks = personaTasks.filter(t => t.status === 'completed').length;
                const progress = personaTasks.length > 0 ? Math.round((completedTasks / personaTasks.length) * 100) : 0;
                
                return (
                  <motion.div
                    key={persona.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card-hover p-6"
                  >
                    {/* Persona Header */}
                    <div className="flex items-center justify-between">
                      <div 
                        className="flex items-center space-x-6 cursor-pointer flex-1"
                        onClick={() => router.push(`/dashboard/chats?persona=${persona.id}`)}
                      >
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-beyond-purple/20 to-beyond-pink/20 flex items-center justify-center flex-shrink-0">
                          {persona.avatar_url ? (
                            <img src={persona.avatar_url} alt={persona.title} className="w-14 h-14 rounded-xl object-cover" />
                          ) : (
                            <Users className="w-8 h-8 text-beyond-purple" />
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-3">
                            <h3 className="text-lg font-semibold text-white truncate">{persona.title}</h3>
                            <span className={cn(
                              'px-2 py-1 rounded-full text-xs font-medium',
                              (persona.status === 'ready' || !persona.status) ? 'bg-emerald-500/20 text-emerald-400' :
                              persona.status === 'processing' ? 'bg-blue-500/20 text-blue-400' :
                              'bg-red-500/20 text-red-400'
                            )}>
                              {persona.status || 'ready'}
                            </span>
                          </div>
                          <p className="text-surface-400 text-sm truncate mt-1">
                            {persona.description || 'No description'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4">
                        {/* Progress - hidden */}
                        <div className="text-right w-24">
                          <div className="h-2 bg-surface-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-beyond-purple rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                        
                        {/* Actions */}
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => router.push(`/dashboard/chats?persona=${persona.id}`)}
                            className="p-2 rounded-lg hover:bg-surface-800 text-surface-400 hover:text-white transition-colors"
                            title="Open persona"
                          >
                            <Play className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => router.push(`/dashboard/chats?persona_id=${persona.id}`)}
                            className="p-2 rounded-lg hover:bg-surface-800 text-surface-400 hover:text-white transition-colors"
                            title="Chat"
                          >
                            <MessageCircle className="w-5 h-5" />
                          </button>
                          <button
                            onClick={(e) => handleDeletePersona(persona.id, e)}
                            className="p-2 rounded-lg hover:bg-red-500/20 text-surface-400 hover:text-red-400 transition-colors"
                            title="Delete persona"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Tasks Section - Hidden */}
                    {personaTasks.length > 0 && (
                      <div className="mt-6 pt-6 border-t border-surface-800">
                        <h4 className="text-sm font-medium text-surface-400 mb-3 flex items-center">
                          <Clock className="w-4 h-4 mr-2" />
                          Tasks
                        </h4>
                        <div className="grid grid-cols-3 gap-3">
                          {personaTasks.map((task) => {
                            const TaskIcon = getTaskIcon(task.type);
                            return (
                              <div 
                                key={task.id}
                                className={cn(
                                  'p-3 rounded-xl border transition-colors',
                                  task.status === 'completed' ? 'bg-emerald-500/10 border-emerald-500/30' :
                                  task.status === 'processing' ? 'bg-blue-500/10 border-blue-500/30' :
                                  'bg-surface-800/50 border-surface-700'
                                )}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center space-x-2">
                                    <TaskIcon className="w-4 h-4 text-beyond-purple" />
                                    <span className="text-sm text-white">{task.type}</span>
                                  </div>
                                  {task.status === 'completed' ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : task.status === 'processing' ? (
                                    <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                                  ) : (
                                    <Clock className="w-4 h-4 text-surface-400" />
                                  )}
                                </div>
                                <div className="h-1.5 bg-surface-700 rounded-full overflow-hidden">
                                  <div 
                                    className={cn(
                                      'h-full rounded-full transition-all',
                                      task.status === 'completed' ? 'bg-emerald-500' :
                                      task.status === 'processing' ? 'bg-blue-500' :
                                      'bg-surface-600'
                                    )}
                                    style={{ width: `${task.progress}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* User Menu */}
      <AnimatePresence>
        {showUserMenu && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50"
            onClick={() => setShowUserMenu(false)}
          >
            <div className="absolute right-4 top-20 w-64 bg-surface-900 border border-surface-800 rounded-xl shadow-xl overflow-hidden">
              <div className="p-4 border-b border-surface-800">
                <p className="text-sm text-surface-400">Signed in as</p>
                <p className="font-medium text-white truncate">{user?.email}</p>
              </div>
              
              {/* Menu Options */}
              <Link 
                href="/dashboard/settings?tab=privacy"
                className="flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
              >
                <Shield className="w-4 h-4" />
                <span>Privacy Policy</span>
              </Link>
              <Link 
                href="/dashboard/settings?tab=terms"
                className="flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
              >
                <File className="w-4 h-4" />
                <span>Terms of Service</span>
              </Link>
              <Link 
                href="/dashboard/settings?tab=contact"
                className="flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Contact</span>
              </Link>
              <Link 
                href="/dashboard/settings?tab=help"
                className="flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Help & Support</span>
              </Link>
              <Link 
                href="/dashboard/settings?tab=notifications"
                className="flex items-center space-x-3 px-4 py-2 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800/30 transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span>Notifications</span>
              </Link>
              <button 
                onClick={handleLogout}
                className="w-full flex items-center space-x-3 px-4 py-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* User Avatar Button */}
      <button
        onClick={() => setShowUserMenu(!showUserMenu)}
        className="fixed bottom-4 right-4 flex items-center space-x-2 px-3 py-2 bg-surface-800/50 hover:bg-surface-800 rounded-xl transition-colors z-40"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
          <span className="text-white text-sm font-semibold">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </span>
        </div>
        <ChevronDown className="w-4 h-4 text-surface-400" />
      </button>

      {/* Create Persona Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-surface-900 border border-surface-800 rounded-2xl p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-white">Create New Persona</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 hover:bg-surface-800 rounded-lg transition-colors"
                >
                  <ChevronDown className="w-5 h-5 text-surface-400 rotate-90" />
                </button>
              </div>

              <form onSubmit={(e) => handleCreatePersona(e)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">
                    Persona Name
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-beyond-purple"
                    placeholder="e.g., Grandfather"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">
                    Relationship
                  </label>
                  <select
                    value={formData.relation}
                    onChange={(e) => setFormData({ ...formData, relation: e.target.value })}
                    className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-beyond-purple"
                    required
                  >
                    <option value="">Select relationship</option>
                    <option value="Grandfather">Grandfather</option>
                    <option value="Grandmother">Grandmother</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Husband">Husband</option>
                    <option value="Wife">Wife</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Friend">Friend</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-beyond-purple resize-none"
                    placeholder="Tell us about this person..."
                    rows={3}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">
                    Purpose
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, purpose: 'memorial' })}
                      className={cn(
                        'p-3 rounded-xl border text-center transition-colors',
                        formData.purpose === 'memorial'
                          ? 'bg-beyond-purple/20 border-beyond-purple text-white'
                          : 'bg-surface-800/50 border-surface-700 text-surface-300 hover:border-surface-600'
                      )}
                    >
                      <FileText className="w-5 h-5 mx-auto mb-2" />
                      <span className="text-sm">Memorial</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, purpose: 'companion' })}
                      className={cn(
                        'p-3 rounded-xl border text-center transition-colors',
                        formData.purpose === 'companion'
                          ? 'bg-beyond-purple/20 border-beyond-purple text-white'
                          : 'bg-surface-800/50 border-surface-700 text-surface-300 hover:border-surface-600'
                      )}
                    >
                      <MessageCircle className="w-5 h-5 mx-auto mb-2" />
                      <span className="text-sm">Companion</span>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full btn-primary py-3 flex items-center justify-center space-x-2 mt-6"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-5 h-5" />
                      <span>Create Persona</span>
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
