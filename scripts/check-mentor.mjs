import {readFile,readdir} from 'node:fs/promises';
import {Script} from 'node:vm';
import {spawnSync} from 'node:child_process';
const files=['scimentra-board-work-rules.js','scimentra-textbook-tools.js','scimentra-select.js','scimentra-lesson-player.js','scimentra-gemini-connection.js','scimentra-mentor-contract.js','scimentra-chalk-board.js','scimentra-live-audio.js','scimentra-mentor-storage.js','scimentra-mentor-ui.js','scimentra-personal-player.js','scimentra-parent-tutor.js','scimentra-teacher-mentor.js','scimentra-prepared-science.js','scimentra-video-contract.js','scimentra-saved-videos.js','scimentra-explanation-popup.js','scimentra-video-renderer.js',...(await readdir('backend/teacher-mentor')).filter(f=>f.endsWith('.mjs')).map(f=>'backend/teacher-mentor/'+f)];
files.push('scimentra-student-interaction.js','scimentra-live-tutor.js');
for(const file of files){const check=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(check.status!==0)throw Error(file+'\n'+check.stderr);}
for(const file of ['scimentra-ai-foundation-tools.html','scimentra-book-learning-support.html','scimentra-interactive-quiz.html','scimentra-answer-key.html','scimentra-teacher-ai-tools.html','scimentra-mentor-workbench.html','scimentra-mentor-admin.html','scimentra-mentor-connection-pilot.html']){
 const html=await readFile(file,'utf8');let part=0;
 for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(match[1].trim())new Script(match[1],{filename:file+':script-'+(++part)});
 for(const match of html.matchAll(/<script[^>]+src="([^"?]+)(?:\?[^" ]*)?"/g))if(!/^https?:/.test(match[1]))await readFile(match[1]);
}
console.log('Teacher Mentor scripts and HTML entry points passed syntax and asset checks.');

