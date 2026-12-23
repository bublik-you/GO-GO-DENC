// Port for a future audio adapter. No microphone, synthesis or playback is started by chat.
export type SpeechPhase = "idle" | "listening" | "thinking" | "speaking" | "interrupted";
export interface SpeechOutput {
  play(stream:AsyncIterable<Uint8Array>,signal:AbortSignal,onJaw:(openness:number)=>void):Promise<void>;
  stop():void;
}
export function speechSession(art:SVGSVGElement, output:SpeechOutput) {
  let active:AbortController|undefined;
  const phase = (value:SpeechPhase)=>{
    art.dataset.speech=value;
    art.style.removeProperty("--wind-jaw");
  };
  function interrupt(){
    active?.abort();
    active=undefined;
    output.stop();
    phase("interrupted");
  }
  return {
    interrupt,
    transition(value:"idle"|"listening"|"thinking"){
      if(active) interrupt();
      phase(value);
    },
    async speak(stream:AsyncIterable<Uint8Array>){
      if(active) interrupt();
      const session=active=new AbortController();
      phase("speaking");
      try {
        await output.play(stream,session.signal,value=>{
          if(active===session && Number.isFinite(value)) art.style.setProperty("--wind-jaw",String(Math.max(0,Math.min(1,value))));
        });
      } finally {
        if(active===session) { active=undefined; phase("idle"); }
      }
    },
  };
}
