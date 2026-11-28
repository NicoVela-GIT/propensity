'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  X,
  Send,
  Bot,
  User,
  Settings,
  TrendingUp,
  ShieldAlert,
  HelpCircle,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import type { Property } from '@/lib/types';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedActions?: string[];
}

export default function AIChatDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [properties, setProperties] = useState<Property[]>([]);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [aiProvider, setAiProvider] = useState('simulation');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Hello! I am your Propensity AI Advisor. I have real-time access to your portfolio metrics, debt schedules, and current FRED interest rates.\n\nHow can I assist your investment strategy today?",
      timestamp: 'Just now',
      suggestedActions: [
        'Which property should I refinance first?',
        'What happens if interest rates rise 100 bps?',
        'Identify trapped equity for 1031 exchange',
        'Analyze my portfolio debt service coverage (DSCR)',
      ],
    },
  ]);

  // Load properties and check API key
  useEffect(() => {
    getAllProperties().then(data => setProperties(data));
    const key = localStorage.getItem('propensity_ai_key');
    const provider = localStorage.getItem('propensity_ai_provider') || 'simulation';
    setHasApiKey(Boolean(key));
    setAiProvider(provider);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Aggregate stats
  const totalValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
  const totalDebt = properties.reduce((sum, p) => sum + (p.mortgageBalance || 0), 0);
  const totalEquity = totalValue - totalDebt;
  const totalRent = properties.reduce((sum, p) => sum + p.monthlyIncome, 0);
  const totalExpenses = properties.reduce((sum, p) => sum + (p.monthlyExpenses || 0), 0);
  const totalDebtService = properties.reduce((sum, p) => sum + (p.mortgagePayment || 0), 0);
  const annualNOI = (totalRent - totalExpenses) * 12;
  const annualDebt = totalDebtService * 12;
  const portfolioDSCR = annualDebt > 0 ? (annualNOI / annualDebt).toFixed(2) : 'N/A';

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    if (!queryText) setInput('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToSend,
          provider: aiProvider,
          apiKey: localStorage.getItem('propensity_ai_key') || '',
          mcpEndpoint: localStorage.getItem('propensity_mcp_endpoint') || '',
          portfolioContext: {
            properties,
            totalValue,
            totalDebt,
            totalEquity,
            dscr: portfolioDSCR,
            fred30Rate: 6.11,
          },
        }),
      });

      const data = await response.json();
      const reply = data.reply || 'Analysis complete.';

      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setIsTyping(false);
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      console.error('Chat API request error:', err);
      setIsTyping(false);
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: 'Unable to complete analysis. Please verify your connection or model settings.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  };

  return (
    <>
      {/* Floating AI Trigger Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="print:hidden no-print fixed bottom-20 lg:bottom-6 right-6 z-40 bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-3.5 sm:px-4 sm:py-3 rounded-full shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center gap-2.5 btn-press border border-blue-400/30"
        title="Ask Propensity AI Advisor"
      >
        <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
        <span className="text-sm font-semibold hidden sm:inline">Ask AI Advisor</span>
        <span className="bg-blue-800/80 text-[10px] text-blue-200 uppercase font-bold px-1.5 py-0.5 rounded">
          MCP
        </span>
      </button>

      {/* Slide-out Chat Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in-up">
          <div className="w-full sm:w-[460px] bg-white h-full shadow-2xl flex flex-col border-l border-gray-200 animate-slide-in-bottom">
            {/* Drawer Header */}
            <div className="p-4 bg-gradient-to-r from-gray-900 via-gray-800 to-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm">Propensity AI Advisor</h3>
                    <Badge variant="outline" className="text-[10px] bg-blue-500/20 text-blue-200 border-blue-400/30">
                      {hasApiKey ? 'BYOK Active' : 'Model Ready'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-gray-300">Grounded in your real estate metrics</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Link
                  href="/settings"
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  title="Configure AI & MCP in Settings"
                >
                  <Settings className="w-4 h-4" />
                </Link>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Portfolio Status Bar */}
            <div className="bg-blue-50/80 px-4 py-2 border-b border-blue-100 text-xs text-blue-900 flex items-center justify-between">
              <span className="font-medium">
                Scope: {properties.length} Properties · ${Math.round(totalValue / 1000)}k Value · {portfolioDSCR}x DSCR
              </span>
              <span className="text-[10px] text-blue-700 bg-blue-100/60 px-1.5 py-0.5 rounded font-mono">
                Live Data
              </span>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm bg-gray-50/40">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex gap-2.5 max-w-[90%]',
                    msg.sender === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
                  )}
                >
                  <div className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold',
                    msg.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-white'
                  )}>
                    {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div className="space-y-2">
                    <div className={cn(
                      'p-3.5 rounded-2xl shadow-2xs leading-relaxed',
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white text-gray-800 border border-gray-200/80 rounded-tl-none whitespace-pre-wrap'
                    )}>
                      {msg.text}
                    </div>

                    {msg.suggestedActions && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
                          Suggested questions:
                        </span>
                        <div className="flex flex-col gap-1">
                          {msg.suggestedActions.map((action, i) => (
                            <button
                              key={i}
                              onClick={() => handleSend(action)}
                              className="text-left text-xs bg-white hover:bg-blue-50 hover:text-blue-700 text-gray-700 p-2 rounded-lg border border-gray-200 transition-colors flex items-center justify-between group"
                            >
                              <span>{action}</span>
                              <ArrowRight className="w-3 h-3 text-gray-400 group-hover:text-blue-600 transition-colors" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex gap-2 items-center text-xs text-gray-500">
                  <Bot className="w-4 h-4 text-blue-600 animate-spin" />
                  <span>AI Advisor is analyzing portfolio cash flows...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Footer */}
            <div className="p-3 bg-white border-t border-gray-200">
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <Input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Ask about refi, cash flow, 1031..."
                  className="text-sm h-10 flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!input.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 h-10 rounded-lg btn-press"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
              <div className="flex items-center justify-between text-[11px] text-gray-400 mt-2 px-1">
                <span>Supports OpenAI, Claude, Gemini & MCP</span>
                <Link href="/settings" onClick={() => setIsOpen(false)} className="text-blue-600 hover:underline">
                  Configure Keys
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
