'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff, Volume2 } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, Button, Card } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { Role } from '@/types';
import { initials } from '@/lib/utils';

type Participant = { id: string; name: string; role: Role };
type CallMode = 'audio' | 'video';
type IncomingCall = { roomId: string; callId: string; mode: CallMode; host: Participant };
type CallSession = { id: string; mode: CallMode; hostId: string; participants: Participant[] };
type Signal = { callId: string; from: Participant; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
type CallResponse = { ok?: boolean; code?: string; error?: string; callId?: string; mode?: CallMode; hostId?: string; participants?: Participant[] };
type Props = { roomId: string; socket: Socket | null; online: boolean };

export function RoomCallPanel({ roomId, socket, online }: Props) {
  const user = useAppSelector((state) => state.auth.user);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [deviceError, setDeviceError] = useState('');
  const activeCallRef = useRef<CallSession | null>(null);
  const incomingCallRef = useRef<IncomingCall | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const offersStartedRef = useRef(new Set<string>());
  const pendingCandidatesRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  const pendingSignalsRef = useRef<Signal[]>([]);

  const setCall = (call: CallSession | null) => { activeCallRef.current = call; setActiveCall(call); };
  const setIncoming = (call: IncomingCall | null) => { incomingCallRef.current = call; setIncomingCall(call); };

  const stopLocalMedia = () => {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
  };

  const closePeer = (peerId: string) => {
    peersRef.current.get(peerId)?.close();
    peersRef.current.delete(peerId);
    offersStartedRef.current.delete(peerId);
    pendingCandidatesRef.current.delete(peerId);
    setRemoteStreams((current) => {
      const next = { ...current };
      delete next[peerId];
      return next;
    });
  };

  const finishCallLocally = () => {
    peersRef.current.forEach((peer) => peer.close());
    peersRef.current.clear();
    offersStartedRef.current.clear();
    pendingCandidatesRef.current.clear();
    pendingSignalsRef.current = [];
    stopLocalMedia();
    setRemoteStreams({});
    setCall(null);
    setIncoming(null);
    setMuted(false);
    setCameraOff(false);
    setBusy(false);
  };

  const ensurePeer = (peerId: string, callId: string, activeSocket: Socket) => {
    const existing = peersRef.current.get(peerId);
    if (existing && existing.connectionState !== 'closed') return existing;
    const connection = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const stream = localStreamRef.current;
    stream?.getTracks().forEach((track) => connection.addTrack(track, stream));
    connection.onicecandidate = (event) => {
      if (!event.candidate || activeCallRef.current?.id !== callId) return;
      activeSocket.emit('room.rtc.signal', { roomId, callId, toUserId: peerId, candidate: event.candidate.toJSON() });
    };
    connection.ontrack = (event) => {
      const remote = event.streams[0];
      if (remote) setRemoteStreams((current) => ({ ...current, [peerId]: remote }));
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'failed') toast.warning('Direct media connection failed. Check your network and try again.');
    };
    peersRef.current.set(peerId, connection);
    return connection;
  };

  const createOfferTo = async (participant: Participant, callId: string, activeSocket: Socket) => {
    if (!user || user.id.localeCompare(participant.id) >= 0 || activeCallRef.current?.id !== callId || offersStartedRef.current.has(participant.id)) return;
    offersStartedRef.current.add(participant.id);
    try {
      const connection = ensurePeer(participant.id, callId, activeSocket);
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      const local = connection.localDescription;
      if (local) {
        activeSocket.emit('room.rtc.signal', { roomId, callId, toUserId: participant.id, description: { type: local.type as 'offer' | 'answer', sdp: local.sdp ?? '' } });
      }
    } catch {
      offersStartedRef.current.delete(participant.id);
      toast.error(`Could not connect to ${participant.name}.`);
    }
  };

  const receiveSignal = async (signal: Signal, activeSocket: Socket) => {
    const session = activeCallRef.current;
    if (!session || session.id !== signal.callId) {
      if (incomingCallRef.current?.callId === signal.callId) pendingSignalsRef.current.push(signal);
      return;
    }
    const connection = ensurePeer(signal.from.id, signal.callId, activeSocket);
    try {
      if (signal.description) {
        await connection.setRemoteDescription(signal.description);
        const waiting = pendingCandidatesRef.current.get(signal.from.id) ?? [];
        pendingCandidatesRef.current.delete(signal.from.id);
        for (const candidate of waiting) await connection.addIceCandidate(candidate);
        if (signal.description.type === 'offer') {
          const answer = await connection.createAnswer();
          await connection.setLocalDescription(answer);
          const local = connection.localDescription;
          if (local) {
            activeSocket.emit('room.rtc.signal', { roomId, callId: signal.callId, toUserId: signal.from.id, description: { type: local.type as 'offer' | 'answer', sdp: local.sdp ?? '' } });
          }
        }
      } else if (signal.candidate) {
        if (connection.remoteDescription) await connection.addIceCandidate(signal.candidate);
        else pendingCandidatesRef.current.set(signal.from.id, [...(pendingCandidatesRef.current.get(signal.from.id) ?? []), signal.candidate]);
      }
    } catch {
      toast.warning('A peer connection could not be negotiated. Try leaving and rejoining the call.');
    }
  };

  useEffect(() => {
    if (!socket) return;
    const onIncoming = (invite: IncomingCall) => {
      if (invite.roomId !== roomId || invite.host?.id === user?.id || activeCallRef.current?.id === invite.callId) return;
      setIncoming(invite);
    };
    const onMemberJoined = (event: { callId: string; participant: Participant; participants: Participant[] }) => {
      if (activeCallRef.current?.id !== event.callId) return;
      setCall({ ...activeCallRef.current, participants: event.participants });
      void createOfferTo(event.participant, event.callId, socket);
    };
    const onMemberLeft = (event: { callId: string; userId: string; participants: Participant[] }) => {
      if (activeCallRef.current?.id !== event.callId) return;
      closePeer(event.userId);
      if (event.userId === user?.id) { finishCallLocally(); return; }
      setCall({ ...activeCallRef.current, participants: event.participants });
    };
    const onEnded = (event: { callId: string; reason?: string }) => {
      if (activeCallRef.current?.id !== event.callId) return;
      finishCallLocally();
      if (event.reason === 'host-ended') toast.message('The host ended the call.');
    };
    const onSignal = (signal: Signal) => { void receiveSignal(signal, socket); };
    const onDeclined = (event: { callId: string; user: Participant }) => {
      if (activeCallRef.current?.id === event.callId) toast.message(`${event.user.name} declined the call.`);
    };
    const onDisconnect = () => { if (activeCallRef.current) finishCallLocally(); };
    socket.on('room.call.incoming', onIncoming);
    socket.on('room.call.member.joined', onMemberJoined);
    socket.on('room.call.member.left', onMemberLeft);
    socket.on('room.call.ended', onEnded);
    socket.on('room.call.declined', onDeclined);
    socket.on('room.rtc.signal', onSignal);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('room.call.incoming', onIncoming);
      socket.off('room.call.member.joined', onMemberJoined);
      socket.off('room.call.member.left', onMemberLeft);
      socket.off('room.call.ended', onEnded);
      socket.off('room.call.declined', onDeclined);
      socket.off('room.rtc.signal', onSignal);
      socket.off('disconnect', onDisconnect);
      finishCallLocally();
    };
  }, [roomId, socket, user?.id]);

  const getLocalMedia = async (mode: CallMode) => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone require a secure browser context. Open this app on localhost or HTTPS.');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  };

  const startCall = async (mode: CallMode) => {
    if (!socket || !online || !user || activeCallRef.current || busy) return;
    setBusy(true);
    setDeviceError('');
    try {
      await getLocalMedia(mode);
      socket.timeout(10000).emit('room.call.start', { roomId, mode }, (timeoutError: Error | null, response?: CallResponse) => {
        setBusy(false);
        if (timeoutError || !response?.ok || !response.callId) {
          stopLocalMedia();
          const reason = response?.error ?? 'The room could not start the call.';
          setDeviceError(reason);
          toast.error(reason);
          return;
        }
        setCall({ id: response.callId, mode, hostId: user.id, participants: response.participants ?? [user] });
        toast.success(`Your ${mode === 'video' ? 'video' : 'voice'} call is live. Room members have been invited.`);
      });
    } catch (error) {
      setBusy(false);
      const reason = error instanceof Error ? error.message : 'Camera or microphone access failed.';
      setDeviceError(reason);
      toast.error(reason);
    }
  };

  const acceptCall = async () => {
    const invite = incomingCallRef.current;
    if (!invite || !socket || !online || busy) return;
    setBusy(true);
    setDeviceError('');
    try {
      await getLocalMedia(invite.mode);
      socket.timeout(10000).emit('room.call.accept', { roomId, callId: invite.callId }, (timeoutError: Error | null, response?: CallResponse) => {
        setBusy(false);
        if (timeoutError || !response?.ok || !response.callId || !response.mode || !response.hostId) {
          stopLocalMedia();
          const reason = response?.error ?? 'This call could not be joined.';
          setDeviceError(reason);
          toast.error(reason);
          return;
        }
        setCall({ id: response.callId, mode: response.mode, hostId: response.hostId, participants: response.participants ?? [] });
        setIncoming(null);
        const queued = pendingSignalsRef.current.splice(0).filter((signal) => signal.callId === response.callId);
        queued.forEach((signal) => { void receiveSignal(signal, socket); });
        for (const participant of response.participants ?? []) void createOfferTo(participant, response.callId, socket);
      });
    } catch (error) {
      setBusy(false);
      const reason = error instanceof Error ? error.message : 'Camera or microphone access failed.';
      setDeviceError(reason);
      toast.error(reason);
    }
  };

  const declineCall = () => {
    const invite = incomingCallRef.current;
    if (invite && socket && online) socket.emit('room.call.decline', { roomId, callId: invite.callId });
    setIncoming(null);
  };

  const endCall = () => {
    const session = activeCallRef.current;
    if (session && socket && online) socket.emit('room.call.end', { roomId, callId: session.id });
    finishCallLocally();
  };

  const toggleMute = () => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = !next; });
    setCameraOff(next);
  };

  return (
    <Card as="section" className="card-pad room-call-panel" aria-label="Room voice and video calls">
      <div className="section-row mt-0 mb-3">
        <div>
          <h2 className="section-heading flex items-center gap-2"><Video size={16} /> Voice &amp; video</h2>
          <p className="section-caption">Direct peer-to-peer media with room members.</p>
        </div>
        <span className={`room-connection-pill${online ? ' is-online' : ''}`}>{online ? 'Ready' : 'Offline'}</span>
      </div>

      {deviceError && <p className="room-call-error" role="alert">{deviceError}</p>}

      {incomingCall && !activeCall && (
        <div className="room-call-incoming">
          <div>
            <strong>{incomingCall.host.name} started a {incomingCall.mode === 'video' ? 'video' : 'voice'} call</strong>
            <p className="section-caption">Join this room call?</p>
          </div>
          <div className="room-call-actions">
            <Button size="sm" onClick={() => void acceptCall()} disabled={!online || busy}>
              <Phone size={14} /> {busy ? 'Joining…' : 'Join call'}
            </Button>
            <Button variant="outline" size="sm" onClick={declineCall} disabled={busy}>Decline</Button>
          </div>
        </div>
      )}

      {activeCall ? (
        <>
          <div className="room-call-stage">
            <MediaTile name={`${user?.name ?? 'You'} (you)`} stream={localStream} muted videoEnabled={activeCall.mode === 'video'} />
            {activeCall.participants
              .filter((participant) => participant.id !== user?.id)
              .map((participant) => (
                <MediaTile key={participant.id} name={participant.name} stream={remoteStreams[participant.id] ?? null} videoEnabled={activeCall.mode === 'video'} />
              ))}
          </div>
          <div className="room-call-controls">
            <span className="section-caption">
              {activeCall.mode === 'video' ? 'Video call' : 'Voice call'} · {activeCall.participants.length} participant{activeCall.participants.length === 1 ? '' : 's'}
            </span>
            <div className="room-call-actions">
              <Button variant={muted ? 'destructive' : 'outline'} size="sm" onClick={toggleMute} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}>
                {muted ? <MicOff size={15} /> : <Mic size={15} />} {muted ? 'Unmute' : 'Mute'}
              </Button>
              {activeCall.mode === 'video' && (
                <Button variant={cameraOff ? 'destructive' : 'outline'} size="sm" onClick={toggleCamera} aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}>
                  {cameraOff ? <VideoOff size={15} /> : <Video size={15} />} {cameraOff ? 'Camera on' : 'Camera off'}
                </Button>
              )}
              <Button variant="destructive" size="sm" onClick={endCall}>
                <PhoneOff size={15} /> {activeCall.hostId === user?.id ? 'End call' : 'Leave call'}
              </Button>
            </div>
          </div>
          <p className="room-call-footnote">
            <Volume2 size={13} /> Audio and video stream directly between participants; signaling runs through the study room.
          </p>
        </>
      ) : (
        <div className="room-call-start">
          <div className="room-call-placeholder">
            <Video size={22} />
            <p>Start a call to talk with people in this room.</p>
          </div>
          <div className="room-call-actions">
            <Button variant="outline" onClick={() => void startCall('audio')} disabled={!online || busy}>
              <Phone size={15} /> {busy ? 'Connecting…' : 'Start voice call'}
            </Button>
            <Button onClick={() => void startCall('video')} disabled={!online || busy}>
              <Video size={15} /> Start video call
            </Button>
          </div>
          {!online && <p className="section-caption">Reconnect to the room before starting or joining a call.</p>}
        </div>
      )}
    </Card>
  );
}

function MediaTile({ name, stream, muted = false, videoEnabled = true }: { name: string; stream: MediaStream | null; muted?: boolean; videoEnabled?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const hasVideo = Boolean(videoEnabled && stream?.getVideoTracks().some((track) => track.readyState === 'live' && track.enabled));

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    if (audioRef.current) audioRef.current.srcObject = stream;
  }, [stream, hasVideo]);

  return (
    <div className="room-media-tile">
      {hasVideo ? (
        <video ref={videoRef} autoPlay playsInline muted={muted} aria-label={`${name} video`} />
      ) : (
        <div className="room-media-avatar">
          <Avatar><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>
          <span>{stream ? name : 'Connecting…'}</span>
        </div>
      )}
      {!hasVideo && stream?.getAudioTracks().length ? <audio ref={audioRef} autoPlay muted={muted} aria-label={`${name} audio`} /> : null}
      <span className="room-media-name">{name}</span>
    </div>
  );
}
