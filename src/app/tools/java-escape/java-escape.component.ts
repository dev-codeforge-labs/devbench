import { SendToMenu } from '../../core/chaining/send-to-menu.component';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { PendingInputService } from '../../core/detection/pending-input.service';
import { ToolStateService } from '../../core/state/tool-state.service';
import { CopyButton } from '../../shared/copy-button/copy-button.component';
import { ToolPage } from '../../shared/tool-page/tool-page.component';
import { escapeProperties, fromJavaLiteral, fromTextBlock, fromUnicodeEscapes, toJavaLiteral, toTextBlock, toUnicodeEscapes, unescapeProperties } from './engine/java-escape';
import { detectUnicodeEscapes } from './java-escape.detector';
type Mode='literal'|'textBlock'|'unicode'|'properties';
@Component({selector:'app-java-escape',imports:[SendToMenu, ToolPage,FormsModule,TranslocoPipe,CopyButton],providers:[provideTranslocoScope('java-escape')],templateUrl:'./java-escape.component.html',styles:':host {display:block} textarea {box-sizing:border-box;width:100%;min-height:9rem;font:inherit;font-family:monospace} select,button,input {font:inherit} label {display:grid;gap:.3rem;margin-block:.6rem} .controls {display:flex;flex-wrap:wrap;gap:.7rem;align-items:center} .result {white-space:pre-wrap;overflow-wrap:anywhere;font-family:monospace}'})
export class JavaEscape {
 protected readonly mode=signal<Mode>('literal'); protected readonly direction=signal<'encode'|'decode'>('encode'); protected readonly input=signal(''); protected readonly output=signal(''); protected readonly error=signal(''); protected readonly modes:Mode[]=['literal','textBlock','unicode','properties']; protected readonly joinLines=signal(false); protected readonly escapeNonAscii=signal(false);
 constructor(){inject(ToolStateService).register({getState:()=>({mode:this.mode(),direction:this.direction(),input:this.input(),joinLines:this.joinLines(),escapeNonAscii:this.escapeNonAscii()}),setState:(value)=>{const s=value as {mode?:unknown;direction?:unknown;input?:unknown;joinLines?:unknown;escapeNonAscii?:unknown};if(!this.modes.includes(s.mode as Mode)||!['encode','decode'].includes(String(s.direction))||typeof s.input!=='string'||typeof s.joinLines!=='boolean'||typeof s.escapeNonAscii!=='boolean')throw Error('Invalid Java escaping state');this.mode.set(s.mode as Mode);this.direction.set(s.direction as 'encode'|'decode');this.input.set(s.input);this.joinLines.set(s.joinLines);this.escapeNonAscii.set(s.escapeNonAscii);this.convert();}});
  const pending=inject(PendingInputService).consume('java-escape');
  if(pending!==undefined){
   this.input.set(pending);
   // A paste suggestion means decoding. Other text sent here keeps the default conversion.
   if(detectUnicodeEscapes(pending)){this.mode.set('unicode');this.direction.set('decode');}
   this.convert();
  }
 }
 protected convert():void{this.error.set('');try{const text=this.input();let result:string;switch(this.mode()){case'literal':result=this.direction()==='encode'?toJavaLiteral(text,{escapeNonAscii:this.escapeNonAscii()}):fromJavaLiteral(text);break;case'textBlock':result=this.direction()==='encode'?toTextBlock(text,this.joinLines()):fromTextBlock(text);break;case'unicode':result=this.direction()==='encode'?toUnicodeEscapes(text):fromUnicodeEscapes(text);break;case'properties':result=this.direction()==='encode'?escapeProperties(text):unescapeProperties(text);break;}this.output.set(result);}catch{this.output.set('');this.error.set('invalid');}}
}
