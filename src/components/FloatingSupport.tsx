import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, X } from 'lucide-react';

interface ChatMessage {
  id: number;
  who: 'bot' | 'user';
  html: string;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 1,
  who: 'bot',
  html: 'ආයුබෝවන්! <strong>නවිත්‍යා නැනසල</strong> වෙත සාදරයෙන් පිළිගනිමු. ඔබට දැනගැනීමට අවශ්‍ය දේ පහතින් තෝරන්න හෝ Type කරන්න:',
};

function getBotReply(msg: string): string {
  const m = msg.toLowerCase();
  if (
    m.includes('fee') ||
    m.includes('ගාස්තු') ||
    m.includes('මුදල්') ||
    m.includes('package') ||
    m.includes('price')
  ) {
    return '<strong>මාසික ගාස්තු පැකේජ:</strong><br>• 1 - 5 ශ්‍රේණි: <strong>රු. 1,000</strong><br>• 6 - 9 ශ්‍රේණි: <strong>රු. 1,500</strong><br>• 10 - 11 ශ්‍රේණි (O/L): <strong>රු. 2,000</strong><br>ඔබේ ශ්‍රේණියට අදාළ මුල් MCQ ප්‍රශ්න 10 සම්පූර්ණයෙන්ම නොමිලේ!';
  }
  if (m.includes('bank') || m.includes('account') || m.includes('බැංකු') || m.includes('ගිණුම')) {
    return '<strong>බැංකු ගිණුම් විස්තර:</strong><br>Account No: <strong>169-2-001-5-0082693</strong><br>Branch: <strong>Galle Main Street (169)</strong><br>Status: Active';
  }
  if (
    m.includes('address') ||
    m.includes('galle') ||
    m.includes('ලිපිනය') ||
    m.includes('whatsapp') ||
    m.includes('tel') ||
    m.includes('071')
  ) {
    return '<strong>NAVITHYA NANASALA | නවිත්‍යා නැනසල</strong><br>ලිපිනය: Galle rd, Galle (ගාළු පාර, ගාල්ල)<br>WhatsApp / Tel: <a href="https://wa.me/94719929453" target="_blank" rel="noopener noreferrer" style="color:#16a34a; font-weight:700;">0719929453</a>';
  }
  if (m.includes('register') || m.includes('login') || m.includes('ලියාපදිංචි')) {
    return 'මුල් පිටුවේ ඇති <strong>Register</strong> බොත්තම ඔබා Student Form එකේ ඔබේ ශ්‍රේණිය ඇතුළත් කරන්න. ඔබේ වසරට අදාළ විෂයන් සහ සිලබස් ප්‍රශ්න පමණක් විවෘත වන අතර, 95% සම්පූර්ණ කළ පසු ඊළඟ වසර විවෘත වේ!';
  }
  if (m.includes('teacher') || m.includes('ගුරු')) {
    return 'ඔබ යම් විෂයකට දුර්වල නම් පද්ධතිය ස්වයංක්‍රීයව ලංකාවේ හොඳම ගුරුවරයා ඔබට යෝජනා කරයි.';
  }
  return 'ස්තුතියි! ඔබගේ ගැටළුව සඳහා අපගේ WhatsApp අංකය (<a href="https://wa.me/94719929453" target="_blank" rel="noopener noreferrer" style="color:#16a34a; font-weight:700;">0719929453</a>) හරහා හෝ ඉහත බොත්තම් මගින් විමසන්න.';
}

export const FloatingSupport: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = { id: Date.now(), who: 'user', html: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    window.setTimeout(() => {
      const botMsg: ChatMessage = {
        id: Date.now() + 1,
        who: 'bot',
        html: getBotReply(trimmed),
      };
      setMessages((prev) => [...prev, botMsg]);
    }, 300);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
    setInput('');
  };

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 bg-slate-900 text-amber-300 border-2 border-amber-500 rounded-full px-4 py-2.5 font-bold text-xs sm:text-sm shadow-xl hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Bot className="w-4 h-4" />
          <span>Auto Chat Bot</span>
        </button>

        <a
          href="https://wa.me/94719929453?text=Hello%20NAVITHYA%20NANASALA%2C%20I%20need%20help!"
          target="_blank"
          rel="noopener noreferrer"
          title="Chat on WhatsApp: 0719929453"
          aria-label="Chat on WhatsApp 0719929453"
          className="w-14 h-14 rounded-full bg-[#25d366] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform"
        >
          <svg width="30" height="30" viewBox="0 0 32 32" fill="white">
            <path d="M16 3C8.82 3 3 8.82 3 16c0 2.29.6 4.53 1.74 6.5L3 29l6.67-1.75A12.92 12.92 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm7.58 18.42c-.32.9-1.85 1.72-2.55 1.82-.68.1-1.53.14-2.47-.16-.57-.18-1.3-.43-2.23-.84-3.93-1.7-6.5-5.67-6.7-5.93-.2-.26-1.6-2.12-1.6-4.05 0-1.93 1.01-2.88 1.37-3.27.36-.39.78-.49 1.04-.49.26 0 .52 0 .75.01.24.01.56-.09.88.67.32.78 1.1 2.68 1.2 2.88.1.2.16.43.03.69-.13.26-.2.42-.39.65-.2.23-.41.51-.59.68-.2.19-.4.4-.17.79.23.39 1.02 1.68 2.19 2.72 1.5 1.34 2.77 1.75 3.16 1.95.39.2.62.17.85-.1.23-.26.98-1.14 1.24-1.53.26-.39.52-.32.88-.19.36.13 2.27 1.07 2.66 1.27.39.2.65.3.75.46.1.16.1.94-.22 1.84z" />
          </svg>
        </a>
      </div>

      {open && (
        <div className="fixed bottom-40 right-5 w-[340px] max-w-[calc(100vw-32px)] bg-white rounded-2xl shadow-2xl border border-slate-300 z-50 overflow-hidden flex flex-col">
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-4 py-3.5 flex items-center justify-between">
            <div>
              <strong className="text-sm block">නවිත්‍යා Auto Assistant</strong>
              <span className="text-xs text-amber-300">NAVITHYA NANASALA · Galle</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chatbot"
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="h-[260px] overflow-y-auto p-3.5 bg-slate-50 flex flex-col gap-2.5 text-xs sm:text-sm"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] px-3.5 py-2.5 rounded-xl leading-relaxed ${
                  m.who === 'user'
                    ? 'bg-amber-500 text-slate-950 font-semibold self-end rounded-br-sm'
                    : 'bg-white border border-slate-200 text-slate-800 self-start rounded-bl-sm'
                }`}
                dangerouslySetInnerHTML={{ __html: m.html }}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 p-2.5 bg-white border-t border-slate-200">
            {[
              { label: 'ගාස්තු (Fees)', query: 'ගාස්තු (Fees)?' },
              { label: 'බැංකු ගිණුම', query: 'බැංකු ගිණුම (Bank)?' },
              { label: 'ලිපිනය & Tel', query: 'ලිපිනය සහ WhatsApp?' },
              { label: 'Register', query: 'ලියාපදිංචි වෙන්නේ කොහොමද?' },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => sendMessage(chip.query)}
                className="bg-amber-50 hover:bg-amber-100 text-slate-900 border border-amber-300 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-2.5 bg-white border-t border-slate-200"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="ප්‍රශ්නයක් අසන්න..."
              autoComplete="off"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
