import { PROFILE_STACK } from '@/entities/Developer';
import React from 'react';

export interface SkillsCodeProps {
  /** Localized role, e.g. "Senior Full-Stack Developer" */
  role: string;
  /** Localized focus line, e.g. "Accessible, tested, maintainable web apps" */
  focus: string;
}

/**
 * Syntax-highlighted `developer.ts` snippet at the top of the Skills section.
 *
 * Selling-oriented object: `role` + `stack` + `focus` only — no age and no
 * other personal data (recruiter audit P0). Property names stay code-English;
 * the stack entries come from the shared `PROFILE_STACK` (proper nouns, same
 * convention as the Skills data).
 *
 * Presentational snippet: localized `role`/`focus` arrive as props from
 * `SkillsCodeWrapper` so this component stays a pure function of its props.
 * Syntax tokens use the `data-code-token` attribute contract consumed by
 * CodeBlock's scoped selectors (no global token classes).
 */
const SkillsCode: React.FC<SkillsCodeProps> = ({ role, focus }) => (
  <>
    <span data-code-token="keyword">const</span> <span data-code-token="property">developer</span> ={' '}
    <span data-code-token="punctuation">{'{'}</span>
    {'\n'}
    {'  '}
    <span data-code-token="property">role</span>:{' '}
    <span data-code-token="string">&apos;{role}&apos;</span>,{'\n'}
    {'  '}
    <span data-code-token="property">stack</span>: <span data-code-token="punctuation">[</span>
    {PROFILE_STACK.map((skill) => (
      <React.Fragment key={skill}>
        {'\n    '}
        <span data-code-token="string">&apos;{skill}&apos;</span>
        <span data-code-token="punctuation">,</span>
      </React.Fragment>
    ))}
    {'\n  '}
    <span data-code-token="punctuation">]</span>,{'\n'}
    {'  '}
    <span data-code-token="property">focus</span>:{' '}
    <span data-code-token="string">&apos;{focus}&apos;</span>
    {'\n'}
    <span data-code-token="punctuation">{'};'}</span>
  </>
);

export default SkillsCode;
