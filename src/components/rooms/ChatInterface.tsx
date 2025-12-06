import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Sparkles } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { streamChatMessage, ChatMessage } from '../../lib/gemini';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { colorOptions } from '../../lib/constants';


interface ChatInterfaceProps {
  roomId: string; // Added roomId to track which room we're in
  roomName: string;
  roomDescription: string;
  inferenceRules: string;
  roomColor: string;
}

export function ChatInterface({ roomId, roomName, roomDescription, inferenceRules, roomColor }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Find the matching color option or fallback to the first one
  const selectedColor = colorOptions.find(c => c.tailwind === roomColor) || colorOptions[0];

  // Reset messages when room changes
  useEffect(() => {
    setMessages([]);
    setInput('');
    setStreamingMessage('');
  }, [roomId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');

    // Add user message
    const newMessages = [...messages, { role: 'user' as const, content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);
    setStreamingMessage('');

    try {
      let fullResponse = '';

      await streamChatMessage(
        userMessage,
        inferenceRules,
        newMessages.slice(0, -1), // Don't include the message we just added
        (chunk) => {
          fullResponse += chunk;
          setStreamingMessage(fullResponse);
        }
      );

      // Add assistant message
      setMessages([...newMessages, { role: 'assistant', content: fullResponse }]);
      setStreamingMessage('');
    } catch (error: any) {
      console.error('Error:', error);
      toast.error('Failed to get response');
      // Remove the user message on error
      setMessages(messages);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-200px)]">
      {/* Room Header */}
      <div className="relative overflow-hidden bg-white/5 backdrop-blur-xl border-b border-white/10 p-6 mb-4">
        {/* Color Overlay */}
        <div
          className="absolute inset-0 opacity-[0.15] pointer-events-none"
          style={{ background: selectedColor.gradient }}
        />

        <div className="relative flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-xl flex items-center justify-center shadow-lg"
            style={{ background: selectedColor.gradient }}
          >
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-100">{roomName}</h2>
            <p className="text-gray-400 text-sm mt-1">{roomDescription}</p>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 space-y-4 mb-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center max-w-md">
              <div className={`w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${roomColor} flex items-center justify-center shadow-xl`}>
                <Sparkles className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-xl font-semibold text-gray-100 mb-2">Welcome to {roomName}!</h3>
              <p className="text-gray-400">
                Start a conversation and I'll help you based on this room's purpose.
              </p>
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[70%] rounded-2xl p-4 ${message.role === 'user'
                ? `bg-gradient-to-br ${roomColor} text-white shadow-lg`
                : 'bg-white/5 backdrop-blur-xl border border-white/10 text-gray-100'
                }`}
            >
              <ReactMarkdown
                components={{
                  p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                  ul: (props) => <ul className="list-disc list-inside mb-2" {...props} />,
                  ol: (props) => <ol className="list-decimal list-inside mb-2" {...props} />,
                  li: (props) => <li className="mb-1" {...props} />,
                  strong: (props) => <strong className="font-bold text-cyan-400" {...props} />,
                  code: (props) => <code className="bg-black/50 px-1 py-0.5 rounded text-sm" {...props} />,
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          </div>
        ))}

        {streamingMessage && (
          <div className="flex justify-start">
            <div className="max-w-[70%] rounded-2xl p-4 bg-white/5 backdrop-blur-xl border border-white/10 text-gray-100">
              <p className="whitespace-pre-wrap">{streamingMessage}</p>
              <span className={`inline-block w-2 h-4 ml-1 animate-pulse bg-gradient-to-br ${roomColor}`}></span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="px-6 pb-6">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-xl">
          <div className="flex items-end gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message..."
              disabled={isLoading}
              className="flex-1 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 min-h-[48px] resize-none"
            />
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className={`bg-gradient-to-br ${roomColor} text-white px-6 h-12 rounded-xl shadow-lg hover:opacity-90 transition-opacity`}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
