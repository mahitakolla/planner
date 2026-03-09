import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Trash2, 
  Calendar, 
  Flag, 
  CheckCircle2, 
  Circle, 
  Sparkles, 
  ChevronDown, 
  ChevronUp,
  Clock,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { Task, Priority, SubTask } from './types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const PRIORITY_COLORS = {
  low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  high: 'bg-rose-100 text-rose-700 border-rose-200',
};

const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem('student-tasks');
    return saved ? JSON.parse(saved) : [];
  });
  const [isAdding, setIsAdding] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    dueDate: '',
    priority: 'medium' as Priority,
  });
  const [isBreakingDown, setIsBreakingDown] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('student-tasks', JSON.stringify(tasks));
  }, [tasks]);

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (PRIORITY_ORDER[a.priority] !== PRIORITY_ORDER[b.priority]) {
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      }
      return new Date(a.dueDate || '').getTime() - new Date(b.dueDate || '').getTime();
    });
  }, [tasks]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    const task: Task = {
      id: crypto.randomUUID(),
      title: newTask.title,
      description: newTask.description,
      dueDate: newTask.dueDate,
      priority: newTask.priority,
      completed: false,
      subTasks: [],
      createdAt: Date.now(),
    };

    setTasks([task, ...tasks]);
    setNewTask({ title: '', description: '', dueDate: '', priority: 'medium' });
    setIsAdding(false);
  };

  const toggleTask = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const breakDownTask = async (task: Task) => {
    setIsBreakingDown(task.id);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Break down this student task into 3-5 actionable subtasks: "${task.title}". ${task.description ? `Context: ${task.description}` : ''}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
              },
              required: ["title"],
            },
          },
        },
      });

      const result = JSON.parse(response.text);
      const newSubTasks: SubTask[] = result.map((st: { title: string }) => ({
        id: crypto.randomUUID(),
        title: st.title,
        completed: false,
      }));

      setTasks(tasks.map(t => t.id === task.id ? { ...t, subTasks: [...t.subTasks, ...newSubTasks] } : t));
    } catch (error) {
      console.error('Failed to break down task:', error);
    } finally {
      setIsBreakingDown(null);
    }
  };

  const toggleSubTask = (taskId: string, subTaskId: string) => {
    setTasks(tasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          subTasks: t.subTasks.map(st => st.id === subTaskId ? { ...st, completed: !st.completed } : st)
        };
      }
      return t;
    }));
  };

  return (
    <div className="min-h-screen bg-stone-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <header className="mb-8 flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-stone-900">Task Planner</h1>
            <p className="text-stone-500 mt-1 italic serif">Organize your academic life with precision.</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 bg-stone-900 text-stone-50 px-4 py-2 rounded-full font-medium shadow-lg"
          >
            <Plus size={20} />
            New Task
          </motion.button>
        </header>

        <AnimatePresence>
          {isAdding && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass rounded-2xl p-6 mb-8 shadow-xl relative overflow-hidden"
            >
              <form onSubmit={addTask} className="space-y-4">
                <input
                  autoFocus
                  type="text"
                  placeholder="What needs to be done?"
                  className="w-full text-xl font-semibold bg-transparent border-none focus:ring-0 placeholder:text-stone-300"
                  value={newTask.title}
                  onChange={e => setNewTask({ ...newTask, title: e.target.value })}
                />
                <textarea
                  placeholder="Add details or context..."
                  className="w-full bg-transparent border-none focus:ring-0 resize-none text-stone-600 placeholder:text-stone-300"
                  rows={2}
                  value={newTask.description}
                  onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                />
                <div className="flex flex-wrap gap-4 items-center pt-2 border-t border-stone-100">
                  <div className="flex items-center gap-2 text-stone-500">
                    <Calendar size={18} />
                    <input
                      type="date"
                      className="bg-transparent border-none focus:ring-0 text-sm"
                      value={newTask.dueDate}
                      onChange={e => setNewTask({ ...newTask, dueDate: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Flag size={18} className="text-stone-500" />
                    <select
                      className="bg-transparent border-none focus:ring-0 text-sm font-medium"
                      value={newTask.priority}
                      onChange={e => setNewTask({ ...newTask, priority: e.target.value as Priority })}
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>
                  </div>
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAdding(false)}
                      className="px-4 py-2 text-stone-500 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2 bg-stone-900 text-stone-50 rounded-full font-medium"
                    >
                      Create Task
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-4">
          {sortedTasks.length === 0 ? (
            <div className="text-center py-20">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-stone-100 text-stone-300 mb-4">
                <CheckCircle2 size={32} />
              </div>
              <p className="text-stone-400 font-medium">No tasks yet. Start by adding one!</p>
            </div>
          ) : (
            sortedTasks.map(task => (
              <motion.div
                layout
                key={task.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`glass rounded-2xl p-5 group transition-all ${task.completed ? 'opacity-60 grayscale' : ''}`}
              >
                <div className="flex gap-4">
                  <button
                    onClick={() => toggleTask(task.id)}
                    className={`mt-1 transition-colors ${task.completed ? 'text-emerald-500' : 'text-stone-300 hover:text-stone-400'}`}
                  >
                    {task.completed ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className={`text-lg font-semibold leading-tight ${task.completed ? 'line-through' : ''}`}>
                          {task.title}
                        </h3>
                        {task.description && (
                          <p className="text-stone-500 text-sm mt-1 line-clamp-2">{task.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full border ${PRIORITY_COLORS[task.priority]}`}>
                          {task.priority}
                        </span>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="text-stone-300 hover:text-rose-500 transition-colors p-1"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 mt-4 text-xs text-stone-400 font-medium">
                      {task.dueDate && (
                        <div className="flex items-center gap-1">
                          <Clock size={14} />
                          <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        </div>
                      )}
                      {task.subTasks.length > 0 && (
                        <div className="flex items-center gap-1">
                          <CheckCircle2 size={14} />
                          <span>{task.subTasks.filter(st => st.completed).length}/{task.subTasks.length} subtasks</span>
                        </div>
                      )}
                      {!task.completed && (
                        <button
                          onClick={() => breakDownTask(task)}
                          disabled={isBreakingDown === task.id}
                          className="flex items-center gap-1 text-stone-900 hover:underline disabled:opacity-50"
                        >
                          {isBreakingDown === task.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Sparkles size={14} />
                          )}
                          AI Breakdown
                        </button>
                      )}
                    </div>

                    {task.subTasks.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-stone-100 pt-4">
                        {task.subTasks.map(sub => (
                          <div key={sub.id} className="flex items-center gap-3 group/sub">
                            <button
                              onClick={() => toggleSubTask(task.id, sub.id)}
                              className={`transition-colors ${sub.completed ? 'text-emerald-500' : 'text-stone-300 hover:text-stone-400'}`}
                            >
                              {sub.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                            </button>
                            <span className={`text-sm ${sub.completed ? 'line-through text-stone-400' : 'text-stone-600'}`}>
                              {sub.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
