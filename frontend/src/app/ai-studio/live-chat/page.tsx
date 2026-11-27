'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, AudioLines, LoaderCircle, Mic, MicOff, Play, Send, Volume2, VolumeX } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { AvatarScene } from '@/components/ai/avatar-scene';
import type { VoiceAgentState } from '@/components/ai/avatar-scene';
import { Button, Card, PageHeader, Textarea } from '@/components/ui';
import { useVoiceChatMutation, useVoiceSpeakMutation, useVoiceSttTokenMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

type TranscriptMessage = { id: string; role: 'user' | 'assistant'; text: string; language?: string };
type ChatTurn = { role: 'user' | 'assistant'; content: string };

const statusText: Record<VoiceAgentState, string> = {
  idle: 'Ready when you are',
  listening: 'Listening to you',
  thinking: 'Putting a helpful answer together',
  speaking: 'Speaking',
  error: 'Needs a moment',
};

function messageId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function LiveChatPage() {
  const [agentState, setAgentState] = useState<VoiceAgentState>('idle');
  const [phase, setPhase] = useState('');
  const [errorText, setErrorText] = useState('');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speechReady, setSpeechReady] = useState(false);
  const [previewingMouth, setPreviewingMouth] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const liveTranscriptRef = useRef('');

  const messagesRef = useRef<TranscriptMessage[]>([]);
  const speakRepliesRef = useRef(speakReplies);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveSocketRef = useRef<WebSocket | null>(null);
  const liveAudioContextRef = useRef<AudioContext | null>(null);
  const liveSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveMuteNodeRef = useRef<GainNode | null>(null);
  const liveTurnProcessingRef = useRef(false);
  const lastTurnRef = useRef({ text: '', at: 0 });
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const [requestSttToken] = useVoiceSttTokenMutation();
  const [chat] = useVoiceChatMutation();
  const [speak] = useVoiceSpeakMutation();

  useEffect(() => { speakRepliesRef.current = speakReplies; }, [speakReplies]);
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'end' });
  }, [messages, agentState, liveTranscript]);

  useEffect(() => () => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    liveProcessorRef.current?.disconnect();
    liveSourceRef.current?.disconnect();
    liveMuteNodeRef.current?.disconnect();
    liveSocketRef.current?.close();
    liveStreamRef.current?.getTracks().forEach((track) => track.stop());
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    void audioContextRef.current?.close();
    void liveAudioContextRef.current?.close();
  }, []);

  const appendMessage = (message: TranscriptMessage) => {
    const updated = [...messagesRef.current, message];
    messagesRef.current = updated;
    setMessages(updated);
  };

  const createHistory = (): ChatTurn[] => messagesRef.current.slice(-12).map((item) => ({ role: item.role, content: item.text }));

  const ensureAudioGraph = async () => {
    const audio = audioRef.current;
    if (!audio) throw new Error('The audio player is not ready yet.');
    let context = audioContextRef.current;
    if (!context) {
      context = new AudioContext();
      audioContextRef.current = context;
    }
    if (!audioSourceRef.current) {
      const source = context.createMediaElementSource(audio);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyser.connect(context.destination);
      audioSourceRef.current = source;
      analyserRef.current = analyser;
    }
    if (context.state === 'suspended') await context.resume();
    return audio;
  };

  const resumeLiveSession = () => {
    const socket = liveSocketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN || !liveStreamRef.current) return;
    liveTurnProcessingRef.current = false;
    liveStreamRef.current.getAudioTracks().forEach((track) => { track.enabled = true; });
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setAgentState('listening');
    setPhase('Live voice is on. Speak whenever you are ready.');
  };

  const stopLiveSession = () => {
    const socket = liveSocketRef.current;
    liveSocketRef.current = null;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'close' }));
    else socket?.close(1000, 'Student ended the voice session');
    liveProcessorRef.current?.disconnect();
    liveProcessorRef.current = null;
    liveSourceRef.current?.disconnect();
    liveSourceRef.current = null;
    liveMuteNodeRef.current?.disconnect();
    liveMuteNodeRef.current = null;
    liveStreamRef.current?.getTracks().forEach((track) => track.stop());
    liveStreamRef.current = null;
    const context = liveAudioContextRef.current;
    liveAudioContextRef.current = null;
    if (context && context.state !== 'closed') void context.close();
    liveTurnProcessingRef.current = false;
    setLiveActive(false);
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setAgentState(audioRef.current && !audioRef.current.paused ? 'speaking' : 'idle');
    setPhase('');
  };

  const playAudio = async (audioUrl: string) => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) throw new Error('The speech provider returned an empty audio file.');
    if (audioUrlRef.current && audioUrlRef.current !== audioUrl) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = audioUrl;
    audio.src = audioUrl;
    audio.muted = muted;
    audio.load();
    setSpeechReady(true);
    setErrorText('');
    try {
      await ensureAudioGraph();
      setAgentState('speaking');
      setPhase('');
      await audio.play();
      setPlaying(true);
      return true;
    } catch {
      setAgentState('idle');
      setPlaying(false);
      setPhase('Tap the play button to hear the reply.');
      return false;
    }
  };

  const answerQuestion = async (question: string, history: ChatTurn[], liveTurn = false) => {
    setAgentState('thinking');
    setPhase('Asking the configured ai model');
    try {
      const result = await chat({ message: question, history }).unwrap();
      appendMessage({ id: messageId(), role: 'assistant', text: result.reply });
      if (speakRepliesRef.current) {
        setPhase('Making a spoken reply');
        try {
          const audio = await speak({ text: result.reply }).unwrap();
          const started = await playAudio(audio);
          if (liveTurn && !started) resumeLiveSession();
        } catch (error) {
          setAgentState('error');
          setPhase('The text answer is ready, but Cartesia and the Fish Audio fallback could not create speech.');
          setErrorText(errorMessage(error, 'Cartesia and the Fish Audio fallback could not create a spoken reply.'));
          if (liveTurn) resumeLiveSession();
        }
      } else {
        setAgentState('idle');
        setPhase('');
        if (liveTurn) resumeLiveSession();
      }
    } catch (error) {
      setAgentState('error');
      setPhase('');
      setErrorText(errorMessage(error, 'The AI could not answer just now. Check the provider setup and try again.'));
      if (liveTurn) resumeLiveSession();
    }
  };

  const submitQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || liveActive || agentState === 'thinking' || agentState === 'listening' || agentState === 'speaking') return;
    setErrorText('');
    setPhase('');
    const history = createHistory();
    appendMessage({ id: messageId(), role: 'user', text: question });
    setDraft('');
    await answerQuestion(question, history);
  };
  const handleLiveTranscript = async (rawText: string) => {
    const transcript = rawText.trim();
    if (!transcript || liveTurnProcessingRef.current) return;
    const normalized = transcript.toLocaleLowerCase();
    const now = Date.now();
    if (lastTurnRef.current.text === normalized && now - lastTurnRef.current.at < 4000) return;
    lastTurnRef.current = { text: normalized, at: now };
    liveTurnProcessingRef.current = true;
    liveStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = false; });
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setErrorText('');
    const history = createHistory();
    appendMessage({ id: messageId(), role: 'user', text: transcript, language: 'live' });
    await answerQuestion(transcript, history, true);
  };

  const startListening = async () => {
    if (liveSocketRef.current || agentState === 'speaking' || playing || (audioRef.current && !audioRef.current.paused)) return;
    setErrorText('');
    setPhase('Connecting live voice…');
    setAgentState('thinking');
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined' || typeof WebSocket === 'undefined') {
      setAgentState('error');
      setPhase('');
      setErrorText('This browser does not support live microphone streaming. You can type your question instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      liveStreamRef.current = stream;
      const { token } = await requestSttToken().unwrap();
      const inputContext = new AudioContext();
      liveAudioContextRef.current = inputContext;
      if (inputContext.state === 'suspended') await inputContext.resume();
      const params = new URLSearchParams({
        model: 'ink-2',
        encoding: 'pcm_s16le',
        sample_rate: String(inputContext.sampleRate),
        cartesia_version: '2026-08-14',
        access_token: token,
      });
      const socket = new WebSocket(`wss://api.cartesia.ai/stt/turns/websocket?${params.toString()}`);
      liveSocketRef.current = socket;
      socket.binaryType = 'arraybuffer';
      await new Promise<void>((resolve, reject) => {
        let opened = false;
        const timeout = window.setTimeout(() => reject(new Error('Cartesia did not open the live speech connection in time.')), 12000);
        socket.onopen = () => { opened = true; window.clearTimeout(timeout); resolve(); };
        socket.onerror = () => { window.clearTimeout(timeout); reject(new Error('Cartesia could not open live speech recognition. Check the account plan and API access.')); };
        socket.onclose = (event) => {
          window.clearTimeout(timeout);
          if (liveSocketRef.current !== socket) return;
          if (!opened) reject(new Error('Cartesia closed the live speech connection before it started.'));
          stopLiveSession();
          if (event.code !== 1000) {
            setAgentState('error');
            setPhase('');
            setErrorText('The live speech connection closed. Check Cartesia access and start a new session.');
          }
        };
      });
      if (liveSocketRef.current !== socket || socket.readyState !== WebSocket.OPEN) throw new Error('Cartesia closed the live speech connection before microphone streaming started.');
      socket.send(JSON.stringify({ type: 'config', turn: { end_timeout_ms: 1200 } }));

      const source = inputContext.createMediaStreamSource(stream);
      const processor = inputContext.createScriptProcessor(4096, 1, 1);
      const muteNode = inputContext.createGain();
      muteNode.gain.value = 0;
      processor.onaudioprocess = (event) => {
        if (socket.readyState !== WebSocket.OPEN || !stream.getAudioTracks().some((track) => track.enabled)) return;
        const samples = event.inputBuffer.getChannelData(0);
        const pcm = new Int16Array(samples.length);
        for (let index = 0; index < samples.length; index += 1) {
          const sample = Math.max(-1, Math.min(1, samples[index]));
          pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }
        socket.send(pcm.buffer);
      };
      source.connect(processor);
      processor.connect(muteNode);
      muteNode.connect(inputContext.destination);
      liveSourceRef.current = source;
      liveProcessorRef.current = processor;
      liveMuteNodeRef.current = muteNode;

      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        let payload: { type?: unknown; text?: unknown; transcript?: unknown; message?: unknown };
        try { payload = JSON.parse(event.data) as typeof payload; }
        catch { return; }
        const type = typeof payload.type === 'string' ? payload.type.toLowerCase() : '';
        const text = typeof payload.text === 'string' ? payload.text : typeof payload.transcript === 'string' ? payload.transcript : '';
        if (type.includes('error')) {
          const message = typeof payload.message === 'string' ? payload.message : 'Cartesia returned a live transcription error.';
          stopLiveSession();
          setAgentState('error');
          setErrorText(message);
          return;
        }
        if (type === 'turn.update' || type === 'turn.eager_end') {
          liveTranscriptRef.current = text;
          setLiveTranscript(text);
        }
        if (type === 'turn.end') void handleLiveTranscript(text.trim() || liveTranscriptRef.current);
      };
      socket.onerror = () => {
        if (liveSocketRef.current !== socket) return;
        stopLiveSession();
        setAgentState('error');
        setErrorText('The live speech connection encountered an error. Try restarting the voice session.');
      };
      setLiveActive(true);
      setAgentState('listening');
      setPhase('Live voice is on. Speak whenever you are ready.');
    } catch (error) {
      stopLiveSession();
      setAgentState('error');
      setPhase('');
      setErrorText(errorMessage(error, 'Could not start live speech recognition. Allow microphone access and try again.'));
    }
  };

  const stopListening = () => stopLiveSession();
  const replaySpeech = async () => {
    if (!audioRef.current || !speechReady) return;
    try {
      await ensureAudioGraph();
      if (liveSocketRef.current?.readyState === WebSocket.OPEN) liveStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = false; });
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
      setAgentState('speaking');
      setPlaying(true);
      setPhase('');
      setErrorText('');
    } catch {
      setErrorText('Your browser could not play the response. Check your audio settings and try again.');
      resumeLiveSession();
    }
  };

  const stopSpeaking = () => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    setPlaying(false);
    if (liveSocketRef.current?.readyState === WebSocket.OPEN) resumeLiveSession();
    else { setAgentState('idle'); setPhase(''); }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (audioRef.current) audioRef.current.muted = nextMuted;
  };

  const previewMouthMotion = () => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    setPreviewingMouth(true);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewingMouth(false);
      previewTimerRef.current = null;
    }, 4000);
  };

  return (
    <AppShell roles={['STUDENT']}>
      <PageHeader eyebrow="STUDENT VOICE STUDIO" title="Live AI voice room" description="Ask a learning question out loud or by text, then watch your AI companion think and speak back." />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,.88fr)_minmax(0,1.12fr)]">
        <section className="overflow-hidden rounded-[26px] border border-slate-800 bg-[#071322] text-white shadow-xl shadow-slate-900/10">
          <div className="relative h-[380px] overflow-hidden bg-[radial-gradient(ellipse_at_50%_42%,rgba(14,116,193,.28),transparent_54%),linear-gradient(155deg,#0b1b30,#071322_65%,#050c16)] sm:h-[440px]">
            <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 sm:p-5">
              <div>
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.18em] text-sky-300">EDUPILOT COMPANION</p>
                <p className="mb-0 mt-1 text-sm font-semibold text-white">Your learning voice partner</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[11px] font-medium text-slate-100 backdrop-blur-sm" aria-live="polite">
                <span className={`size-2 rounded-full ${agentState === 'error' ? 'bg-rose-400' : agentState === 'listening' ? 'animate-pulse bg-sky-300' : agentState === 'speaking' ? 'animate-pulse bg-cyan-300' : 'bg-emerald-400'}`} />
                {statusText[agentState]}
              </span>
            </div>
            <AvatarScene state={previewingMouth ? 'speaking' : agentState} analyserRef={analyserRef} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-[#071322] to-transparent" />
            <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center px-4">
<p className="m-0 max-w-[90%] text-center text-xs font-medium text-slate-200/90" aria-live="polite">{previewingMouth ? 'Previewing mouth movement for four seconds.' : liveTranscript ? `You: ${liveTranscript}` : phase || (agentState === 'listening' ? 'Speak naturally. The agent answers when you pause.' : 'Audio replies animate the mouth with the voice.')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 border-t border-white/10 px-4 py-4 sm:gap-3 sm:px-5">
            {liveActive ? (
              <Button size="lg" onClick={stopListening} className="min-w-40"><MicOff size={17} />Stop live session</Button>
            ) : (
              <Button size="lg" onClick={() => void startListening()} disabled={agentState === 'thinking' || agentState === 'speaking' || playing} className="min-w-40"><Mic size={17} />{agentState === 'thinking' ? 'Please wait…' : agentState === 'speaking' ? 'AI is speaking' : 'Start live talking'}</Button>
            )}
            {playing ? (
              <Button variant="outline" size="lg" onClick={stopSpeaking} className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"><span className="text-lg leading-none">■</span>Stop speaking</Button>
            ) : speechReady && <Button variant="outline" size="lg" onClick={() => void replaySpeech()} className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"><Play size={15} />Play reply</Button>}
            {speechReady && <Button variant="ghost" size="icon" aria-label={muted ? 'Unmute spoken replies' : 'Mute spoken replies'} title={muted ? 'Unmute spoken replies' : 'Mute spoken replies'} onClick={toggleMute} className="border border-white/15 text-slate-100 hover:bg-white/10 hover:text-white">{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</Button>}
          </div>
        </section>

        <Card as="section" className="flex min-h-[560px] flex-col overflow-hidden p-0" aria-label="Conversation with your AI companion">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-700"><AudioLines size={18} /></span>
              <div className="min-w-0"><h2 className="m-0 truncate text-sm font-bold text-foreground">Conversation</h2><p className="m-0 mt-1 text-[11px] text-muted-foreground">Your transcript stays in this browser session.</p></div>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input type="checkbox" checked={speakReplies} onChange={(event) => setSpeakReplies(event.target.checked)} className="size-4 accent-orange-600" />
              Speak replies
            </label>
          </div>

          <div className="min-h-[300px] flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite" aria-relevant="additions text">
            {!messages.length && (
              <div className="grid min-h-[280px] place-items-center py-8 text-center">
                <div className="max-w-sm">
                  <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-orange-50 text-orange-600"><AudioLines size={23} /></div>
                  <h3 className="m-0 text-base font-bold text-slate-900">Hi, I’m here to help you learn.</h3>
                  <p className="mb-0 mt-2 text-sm leading-relaxed text-slate-500">Ask about a tricky idea, request an example, or tell me what you are studying. You can speak or type.</p>
                </div>
              </div>
            )}
            {messages.map((message) => (
              <motion.div key={message.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] rounded-2xl px-4 py-3 ${message.role === 'user' ? 'rounded-br-md bg-slate-900 text-white' : 'rounded-bl-md border border-orange-100 bg-orange-50/80 text-slate-800'}`}>
                  <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed">{message.text}</p>
                  <p className={`mb-0 mt-2 text-[9px] font-semibold uppercase tracking-[.12em] ${message.role === 'user' ? 'text-slate-300' : 'text-orange-700'}`}>
                    {message.role === 'assistant' ? 'EduPilot AI' : message.language === 'live' ? 'Live transcript' : message.language ? `Your transcript · ${message.language}` : 'You'}
                  </p>
                </div>
              </motion.div>
            ))}
            {agentState === 'thinking' && <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><LoaderCircle size={14} className="animate-spin text-orange-500" />{phase || 'Thinking…'}</div>}
            {errorText && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800">{errorText}</div>}
            <div ref={transcriptEndRef} />
          </div>

          <form onSubmit={(event) => { event.preventDefault(); void submitQuestion(draft); }} className="border-t border-border bg-slate-50/70 p-4 sm:p-5">
            <label htmlFor="voice-agent-message" className="mb-2 block text-xs font-semibold text-slate-700">Or type your question</label>
            <div className="flex items-end gap-2">
              <Textarea id="voice-agent-message" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submitQuestion(draft); } }} maxLength={1200} rows={2} placeholder="What would you like help understanding?" disabled={agentState === 'thinking' || agentState === 'listening' || agentState === 'speaking'} className="min-h-[58px] resize-y bg-white" />
              <Button type="submit" aria-label="Send message" title="Send message" disabled={!draft.trim() || agentState === 'thinking' || agentState === 'listening' || agentState === 'speaking'} className="size-11 shrink-0 rounded-xl p-0"><Send size={16} /></Button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>Enter to send · Shift + Enter for a new line</span>
              <span>{draft.length}/1200</span>
            </div>
          </form>
          <audio ref={audioRef} className="sr-only" onPlay={() => { setPlaying(true); setAgentState('speaking'); }} onEnded={() => { setPlaying(false); if (liveSocketRef.current?.readyState === WebSocket.OPEN) resumeLiveSession(); else { setAgentState('idle'); setPhase(''); } }} onPause={() => { if (audioRef.current?.currentTime) { setPlaying(false); if (liveSocketRef.current?.readyState === WebSocket.OPEN) resumeLiveSession(); else { setAgentState('idle'); setPhase(''); } } }} onError={() => { if (speechReady) { setPlaying(false); setAgentState('error'); setErrorText('Your browser could not decode the spoken reply.'); resumeLiveSession(); } }} />
        </Card>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs leading-relaxed text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="m-0">Live speech uses Cartesia Ink. Spoken replies use the young Corey voice on Cartesia, with Fish Audio as a backup. Your configured OpenRouter model answers questions.</p>
        <Link href="/ai-studio" className="inline-flex shrink-0 items-center gap-1 font-semibold text-orange-700 hover:text-orange-800"><ArrowLeft size={14} />Back to AI Studio</Link>
      </div>
      <p className="sr-only">Voice agent for students. Transcript is held in browser state and is not saved to the EduPilot database.</p>
    </AppShell>
  );
}
