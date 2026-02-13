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
  const { user, isAuthenticated, logout } = useAuthStore();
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
    purpose: 'memorial' as const,
  });

  // Initialize personas from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Tasks are already managed by zustand persist - no manual loading needed
      setInitialized(true);
    }
  }, [setPersonas]);

  const handleLogout = () => {
    logout();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/');
  };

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
    }
  }, [isAuthenticated, initialized]);

  const loadPersonas = async () => {
    try {
      const response = await apiClient.listPersonas();
      if (response.data.data) {
        const personasData = response.data.data as any[];
        // Preserve existing tasks by merging - only update personas, don't touch tasks
        setPersonas(personasData);
      }
    } catch (error) {
      console.error('Failed to load personas:', error);
    }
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
      
      setShowCreateModal(false);
      setFormData({ title: '', description: '', relation: '', purpose: 'memorial' });
      
      toast.success('Persona created!');
      
      // Redirect to chats page instead of persona detail
      router.push(`/dashboard/chats?persona=${newPersona.id}`);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      toast.error(err.response?.data?.error?.message || 'Failed to create persona');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeletePersona = async (personaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this persona? All associated tasks and memories will be removed.')) {
      return;
    }
    
    try {
      console.log('Deleting persona:', personaId);
      await apiClient.deletePersona(personaId);
      console.log('API delete successful, removing from store...');
      removePersona(personaId);
      console.log('Persona removed from store');
      
      // Force refresh from localStorage to ensure consistency
      const storedData = localStorage.getItem('persona-storage');
      if (storedData) {
        const parsed = JSON.parse(storedData);
        if (parsed.state) {
          // Filter out the deleted persona and its tasks
          parsed.state.personas = parsed.state.personas.filter((p: any) => p.id !== personaId);
          parsed.state.tasks = parsed.state.tasks.filter((t: any) => t.persona_id !== personaId);
          localStorage.setItem('persona-storage', JSON.stringify(parsed));
          console.log('localStorage updated:', parsed.state.tasks.length, 'tasks remaining');
        }
      }
      
      toast.success('Persona deleted successfully');
    } catch (error) {
      console.error('Failed to delete persona:', error);
      toast.error('Failed to delete persona');
    }
  };

  const getTasksForPersona = (personaId: string): Task[] => {
    return tasks.filter(t => t.persona_id === personaId);
  };

  const getTaskIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'upload memories':
      case 'upload':
        return Upload;
      case 'voice recording':
      case 'voice':
        return Mic;
      case 'avatar generation':
      case 'avatar':
        return Image;
      default:
        return FileText;
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-950">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Please sign in to continue</h1>
          <Link href="/login" className="btn-primary">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-surface-900/50 backdrop-blur-xl border-r border-surface-800/50 p-4">
        <div className="flex items-center space-x-2 mb-8 px-2">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-beyond-purple to-beyond-pink flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold gradient-text">Beyond Life AI</span>
          </Link>
        </div>

        <nav className="space-y-2">
          <Link 
            href="/dashboard"
            className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-beyond-purple/20 text-white"
          >
            <Users className="w-5 h-5" />
            <span>Personas</span>
          </Link>
          <Link 
            href="/dashboard/chats"
            className="flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Chats</span>
          </Link>
          <Link 
            href="/dashboard/settings"
            className="flex items-center space-x-3 px-4 py-3 rounded-xl text-surface-400 hover:text-white hover:bg-surface-800/50 transition-colors"
          >
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </Link>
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
              </motion.div>
            )}
          </AnimatePresence>
        </div>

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
                                      'h-full transition-all duration-300',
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

      {/* Create Persona Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-surface-900 rounded-2xl border border-surface-800 w-full max-w-lg p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Create New Persona</h2>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-surface-400 hover:text-white"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreatePersona} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">
                  Persona Name *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-beyond-purple"
                  placeholder="e.g., Grandma Sarah"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">
                  Your Relation *
                </label>
                <input
                  type="text"
                  value={formData.relation}
                  onChange={(e) => setFormData({ ...formData, relation: e.target.value })}
                  className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-beyond-purple"
                  placeholder="e.g., Granddaughter, Son, Friend"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-3 bg-surface-800 border border-surface-700 rounded-xl text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-beyond-purple resize-none"
                  rows={3}
                  placeholder="Tell us about this person..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">
                  Purpose
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: 'memorial', label: 'Memorial', icon: Users },
                    { value: 'therapeutic', label: 'Therapeutic', icon: MessageCircle },
                    { value: 'educational', label: 'Educational', icon: FileText },
                    { value: 'entertainment', label: 'Entertainment', icon: Sparkles },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, purpose: option.value as typeof formData.purpose })}
                      className={cn(
                        'p-4 rounded-xl border transition-colors flex items-center space-x-2',
                        formData.purpose === option.value
                          ? 'border-beyond-purple bg-beyond-purple/20 text-white'
                          : 'border-surface-700 text-surface-400 hover:border-surface-600'
                      )}
                    >
                      <option.icon className="w-5 h-5" />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3 rounded-xl border border-surface-700 text-white hover:bg-surface-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 btn-primary py-3 flex items-center justify-center"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 mr-2" />
                      Create Persona
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
