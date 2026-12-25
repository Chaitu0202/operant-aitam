import type { AIEmployee, NavigationSection } from '../../types/netra';

export type Intent =
  | { type: 'open'; section: NavigationSection }
  | { type: 'person'; id: string }
  | { type: 'scan' }
  | { type: 'call'; id: string | null }
  | { type: 'theme'; dark: boolean };

const PLACES: [NavigationSection, string][] = [
  ['overview', 'home|overview|dashboard'],
  ['office', '(3d |virtual )*office'],
  ['workforce', '(ai )?(team|workforce|employees|people)'],
  ['command', 'chat|conversation|command cent(er|re)'],
  ['studio', '(employee )?studio|new (ai )?employee'],
  ['repositories', 'repositor(y|ies)|repos?|code'],
  ['secrets', 'secrets?|leaked (keys|secrets)|credentials'],
  ['investigations', 'investigations?'],
  ['risk', 'risks?'],
  ['remediation', '(waiting |pending )?(fix|fixes|patches|approvals|remediations?)( cent(er|re))?'],
  ['monitoring', 'monitoring|alerts'],
  ['connectors', 'integrations?|connectors?'],
  ['reports', 'reports?|analytics'],
  ['audit', 'audit( logs?)?|logs?|history'],
  ['settings', 'settings|preferences'],
];

/**
 * Handles commands the app can carry out itself, so they work instantly and without an AI key.
 * Anything that is not clearly one of these goes to NETRA as a question.
 */
export function readIntent(input: string, employees: AIEmployee[]): Intent | null {
  const text = input.toLowerCase().replace(/^(hey |ok )?netra[,:]?\s+/, '').replace(/^please\s+|[.!?]+$|\s+please[.!]*$/g, '').trim();
  if (/^(run|start|do) (a |the |another )?(new )?((full |security |repository |code )*)scan$|^(re)?scan( now)?$/.test(text)) return { type: 'scan' };
  const line = /^(?:call|talk to|phone|speak (?:to|with))(?: (.+))?$/.exec(text);
  if (line) {
    const who = line[1];
    if (!who || /^(netra|the team|someone|agent|voice agent|my agent)$/.test(who)) return { type: 'call', id: null };
    const callee = employees.find((e) => e.name.toLowerCase() === who || e.designation.toLowerCase() === who);
    if (callee) return { type: 'call', id: callee.id };
  }
  const mode = /^(switch to |use |turn on )?(dark|light)( mode| theme)$/.exec(text);
  if (mode) return { type: 'theme', dark: mode[2] === 'dark' };
  const target = /^(?:open|show(?: me)?|go to|take me to|view|find|where is|review)\s+(?:the |our |my |all )?(.+?)(?: page| screen)?$/.exec(text)?.[1];
  if (!target) return null;
  for (const [section, names] of PLACES) {
    if (new RegExp(`^(?:${names})$`).test(target)) return { type: 'open', section };
  }
  const person = employees.find((e) => e.name.toLowerCase() === target || e.designation.toLowerCase() === target);
  return person ? { type: 'person', id: person.id } : null;
}
