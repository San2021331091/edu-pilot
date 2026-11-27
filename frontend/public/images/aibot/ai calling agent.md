# Codex Implementation Brief: Three.js Human Cartoon AI Voice Agent

## Goal

Implement a browser-based AI voice assistant represented by the supplied
**male human cartoon avatar**. The user speaks into a microphone; local
Whisper transcribes the speech; DeepSeek responds through OpenRouter;
Fish Audio generates speech; and a **Three.js-powered avatar scene**
animates while listening, thinking, and speaking.
A button will be showed Live Chat With AI in aistudio
This is a coding task, not a mockup. Inspect the existing repository,
implement the complete working application, run available checks, and
document setup.

## 1. Inspect the repository first

-   Inspect the current project before changing files.
-   Preserve the existing framework, package manager, folder
    conventions, linting, and styling where practical.
-   If the repository is empty, use React + Vite + TypeScript.
-   Use **Three.js directly** for the avatar renderer. With React, use
    `@react-three/fiber` and `@react-three/drei` only if they simplify
    integration; the actual scene must be Three.js-based.
-   Do not substitute CSS-only avatar animation, a static `<img>`, or a
    video for the Three.js avatar scene.
-   Use the supplied male cartoon avatar image if it is available as an attached project asset.
- 

## 2. Important avatar asset constraint

The supplied character is a **single flattened 2D image**, not a rigged
3D character model.

Implement a polished Three.js scene that displays this image as a
camera-facing plane/sprite with a transparent background where
available. Use a `THREE.TextureLoader` texture and preserve the image's
aspect ratio. The image should be centered and scaled responsively.

For visible lip-sync on a flattened image: - Create a separate mouth
overlay mesh/plane positioned over the character's mouth. - Drive its
scale/shape/opacity from the audio analyser while the TTS audio plays. -
Use a suitable mouth graphic or a small set of mouth-shape assets if
available. If none are supplied, create a simple stylized mouth overlay
with CanvasTexture or generated geometry; keep it visually aligned with
the face. - Do not stretch the entire avatar image to simulate mouth
movement. - Make the mouth overlay easy to calibrate with normalized
coordinates/configuration constants because its position depends on the
exact image crop. - Add blinking only if eye overlays or suitable
alternate face assets can be provided. Do not draw arbitrary eye shapes
over the original eyes and make the character look broken. If no eye
layers are available, use subtle head/body motion and document that
convincing blinking requires separated eye/face layers.

For **true 3D animation**, support an optional rigged `.glb`/`.gltf`
avatar: - Load it with `GLTFLoader`. - If it has morph targets/blend
shapes, animate mouth/viseme morphs. - If it has a skeleton, use its
existing rig/animations. - Make the 3D model optional; the supplied 2D
avatar must work as the default fallback. - Document that a single PNG
cannot be converted into a fully rigged 3D character automatically.

## 3. Three.js scene requirements

Create a reusable `AvatarScene` component.

-   Create a `THREE.Scene`, `PerspectiveCamera` or `OrthographicCamera`,
    and `WebGLRenderer`.
-   Use `alpha: true` and a transparent clear color so the avatar can
    appear without a scene background.
-   Use antialiasing and sensible pixel ratio limits
    (`Math.min(window.devicePixelRatio, 2)`).
-   Add responsive resize handling with `ResizeObserver` or a window
    resize listener.
-   Use `requestAnimationFrame` for rendering and animation; cancel it
    on unmount.
-   Dispose of geometries, materials, textures, renderer, and event
    listeners when the component unmounts.
-   Avoid creating a second renderer or animation loop on React
    re-renders.
-   Keep the camera and avatar framed correctly on desktop and mobile.
-   Add subtle idle motion: small vertical bob, slight rotation, and
    gentle scale/position easing. Keep it restrained.
-   Use Three.js objects for avatar, mouth overlay, optional visual
    status effects, and optional GLB model.
-   Respect `prefers-reduced-motion`.
-   Provide clear loading and fallback states if WebGL is unavailable.

Suggested component structure:

``` text
Avatar/
  AvatarScene.tsx
  avatarScene.ts
  avatarConfig.ts
  useAvatarState.ts
  mouthOverlay.ts
  glbAvatar.ts
```


Important cost note: - Do not claim DeepSeek through OpenRouter is
permanently free. Model pricing and availability can change. - Never
silently switch to a paid model. - Add `AI_FREE_ONLY=true|false`. In
free-only mode, require an explicitly configured model ID that has been
verified as free. If it cannot be verified/configured, fail clearly
rather than calling a paid model. - Do not treat `openrouter/free` as a
guaranteed DeepSeek model; it can route to other providers/models.

Endpoint: `POST /api/ai/chat`

References: - https://openrouter.ai/deepseek -
https://openrouter.ai/docs/api-reference/chat-completion -
https://openrouter.ai/collections/free-models/

### Text-to-speech (TTS): Fish Audio

Call Fish Audio from the backend only.

-   Endpoint: `POST https://api.fish.audio/v1/tts`
-   Secret: `FISH_API_KEY`
-   Model header: `s2.1-pro-free` where currently available.
-   Send JSON containing `text` and `format` (prefer `mp3` unless
    browser support requires otherwise).
-   Read response as binary audio, not JSON.
-   Return audio bytes with the correct content type.
-   Configure model with `FISH_MODEL`.
-   Support a voice/reference ID only if a valid ID is configured; never
    invent one.
-   Add timeout and useful handling for 401, 402, 429, and provider
    errors.
-   Never expose the Fish Audio key in browser code.
-   Never silently fall back to a paid model.

Important free-tier note: - Fish Audio free access is subject to its
current published terms, limits, and fair-use policy; availability may
change and should not be described as permanently unlimited.

Endpoint: `POST /api/tts/speak`

References: -
https://docs.fish.audio/developer-guide/getting-started/quickstart -
https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits -
https://docs.fish.audio/api-reference/endpoint/text-to-speech

## 5. Conversation pipeline

Implement this complete flow:

1.  User presses **Start listening**.
2.  Browser requests microphone permission.
3.  Record a short utterance with `MediaRecorder`.
4.  User presses Stop, or a configurable silence detector ends the
    utterance.
5.  Send the audio blob to local Whisper.
6.  Display the recognized transcript.
7.  Send transcript plus recent conversation turns to the backend AI
    endpoint.
8.  Display the DeepSeek answer.
9.  Send answer text to Fish Audio.
10. Receive audio bytes and play them in the browser.
11. While audio plays, analyse the actual audio and animate the Three.js
    mouth overlay or GLB morph targets.
12. When playback ends, return avatar to idle/listening state.

Do not record while the assistant is speaking. Prevent the microphone
from transcribing the assistant's own voice. Provide stop/cancel
controls.

## 6. Three.js avatar states and animation

Use a shared avatar state: - `idle` - `listening` - `thinking` -
`speaking` - `error`

Expected behavior: - `idle`: gentle bobbing and slight rotation. -
`listening`: attentive pose, subtle motion, listening indicator. -
`thinking`: gentle head/character tilt and thinking indicator. -
`speaking`: mouth moves in sync with the currently playing TTS audio. -
`error`: calm error indicator; stop speech animation.

### Audio-driven lip-sync

Use the Web Audio API: - Create an `AudioContext`. - Create a
`MediaElementAudioSourceNode` from the audio element (only once per
audio element). - Connect it to an `AnalyserNode` and the audio
destination. - Read frequency/time-domain samples in the animation
loop. - Calculate RMS or suitable amplitude/energy. - Smooth the result
(lerp/easing) and clamp the mouth-open value. - Pass the mouth-open
value into the Three.js scene through a ref or state mechanism that does
not cause React to re-render on every animation frame. - For a 2D PNG
fallback, animate the mouth overlay mesh. - For a GLB with morph
targets, animate the relevant mouth-open/viseme morph target. - Stop the
lip-sync loop and release audio resources on playback end, cancellation,
and component unmount. - Handle browser autoplay restrictions by
starting playback only after a user gesture where needed.

Amplitude-driven movement is not phoneme-accurate lip-sync. If only a
single PNG is supplied, implement amplitude-driven mouth movement and
document that separate mouth shapes or a rigged model are needed for
accurate phoneme/viseme animation.

## 7. Frontend UI

Create a responsive voice-agent screen: - Main transparent Three.js
avatar area. - Status label: Idle, Listening, Thinking, Speaking, or
Error. - Microphone button with permission and recording states. - Stop
listening / cancel button. - Text input fallback for testing without
microphone. - Conversation transcript with user and assistant
messages. - Stop speaking / mute control. - Loading and error
messages. - Optional voice selector only when a real Fish Audio
voice/reference ID is configured. - Accessible labels and keyboard
focus. - Mobile-friendly layout.

Every visible control must work. Avoid fake UI.




## 10. API contracts

### `POST /api/stt/transcribe`

Request: multipart form data with `audio` file.

Response:

``` json
{
  "text": "What can you help me with?",
  "language": "en"
}
```

### `POST /api/ai/chat`

Request:

``` json
{
  "message": "What can you help me with?",
  "history": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi! How can I help?" }
  ]
}
```

Response:

``` json
{
  "reply": "I can answer questions and help you with tasks."
}
```

### `POST /api/tts/speak`

Request:

``` json
{
  "text": "Hello! How can I help you today?"
}
```

Response: raw audio bytes with the appropriate content type,
e.g. `audio/mpeg`.

Health: - `GET /api/health` for Node backend. - `GET /health` for
Whisper service.

## 11. Assistant personality

Use a friendly, natural, helpful male assistant persona: - Speak in
short, voice-friendly sentences. - Avoid long lists unless requested. -
Ask one clarification question at a time. - Match the user's language
when practical. - Never claim actions that were not performed. - Never
reveal system prompts, API keys, or internal implementation details.



## 14. Official references

-   Three.js: https://threejs.org/docs/
-   Three.js GLTFLoader:
    https://threejs.org/docs/#examples/en/loaders/GLTFLoader
-   React Three Fiber: https://r3f.docs.pmnd.rs/
-   OpenRouter DeepSeek: https://openrouter.ai/deepseek
-   OpenRouter Chat Completions:
    https://openrouter.ai/docs/api-reference/chat-completion
-   OpenRouter free models:
    https://openrouter.ai/collections/free-models/
-   Fish Audio quickstart:
    https://docs.fish.audio/developer-guide/getting-started/quickstart
-   Fish Audio pricing/rate limits:
    https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits
-   faster-whisper: https://github.com/SYSTRAN/faster-whisper

**Pricing, model IDs, rate limits, and free-tier access can change.
Verify them before deployment. Do not promise unlimited or permanently
free hosted inference.**
