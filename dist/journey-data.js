import {hurdles} from './journey-route.js';

const entries = [
  {date:'May 2023', name:'Class 10 · Brain International School', text:''},
  {date:'May 2025', name:'Class 12 · Richmondd Global School', text:''},
  {date:'2025', name:'Vellore Institute of Technology', text:'Started a BTech in Computer Science, with expected graduation in 2029.'},
  {date:'Jan 2026–Present', name:'Junior Core · Bulls and Bears, VIT', text:'Joined VIT’s finance club, with interests in cryptocurrency and trade finance.'},
  {date:'May–Jun 2026', name:'Web Development Intern · InAmigos Foundation', text:'Supported the foundation’s digital initiatives through web development and team collaboration.'},
  {date:'May–Jun 2026', name:'Artificial Intelligence Intern · Decodelabs', text:'Worked on hands-on AI projects and explored large language models.'},
  {date:'21 Jun 2026', name:'NeuroX · Judges’ Special Mention', text:'Built with Tushaar Bharara at HackBriven’s NeuroX. The judges called the team onstage for a special mention.'},
  {date:'2026 · Exact date unconfirmed', name:'Smart India Hackathon · VIT internal selection', text:'Team Algorythms cleared the internal round with Phantasm, a transaction security prototype.'},
  {date:'Sep–Nov 2026', name:'AI & Machine Learning Intern · Happytring', text:'Focused on AI pipelines and workflows powered by large language models.'},
  {date:'18–19 Sep 2026', name:'VinHack · Third place', text:'Team SeedheCode built a transaction security prototype at graVITas with Tushaar Bharara and Daksh Sabarwal.'},
  {date:'Oct 2026', name:'Artificial Intelligence Intern · InAmigos Foundation', text:'Returned to InAmigos for a separate, month-long AI internship focused on hands-on projects.'},
  {date:'Dec 2026–Present', name:'UI/UX Intern · Solkrit', text:'Designing user flows, wireframes and prototypes, with reusable components and engineering handoff.'},
];
export const milestones=entries.map((entry,i)=>({...entry,x:hurdles[i].marker}));
