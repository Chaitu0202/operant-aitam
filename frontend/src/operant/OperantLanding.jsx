import art from './office-concept.jpg?inline'
import reception from './reception.jpg?inline'
import React, {useState} from 'react'
import {ArrowRight, BriefcaseBusiness, Check, Code2, Megaphone, Palette, TrendingUp, Wallet} from 'lucide-react'
import './operant-landing.css'
import './ivory.css'

/* Same order as the cabins in the 3D office. */
const departments = [
  {name:'Marketing', icon:Megaphone, people:'Campaigns, Content, Brand', work:'Launch plans, emails and messaging'},
  {name:'Sales', icon:BriefcaseBusiness, people:'Sales, Accounts, Sales Analysis', work:'Prospect lists, offers and forecasts'},
  {name:'Growth', icon:TrendingUp, people:'Growth, SEO, Market Research', work:'Customer research, search and channel tests'},
  {name:'Creative', icon:Palette, people:'Creative, Design, Video', work:'Pitches, page layouts and video edits'},
  {name:'Technology', icon:Code2, people:'Engineering, Product, Automation', work:'Signup flows, integrations and routing'},
  {name:'Finance & Ops', icon:Wallet, people:'Finance, Operations, Budgeting', work:'Spend reviews, reports and budgets'},
]

const steps = [
  {title:'Describe the business', text:'Answer four to six short questions: what you sell, who needs it, and what should happen in the next 30 days.', view:'brief'},
  {title:'Check the plan', text:'You get one task a week for four weeks, each with an owner. Rewrite any of them before work starts.', view:'plan'},
  {title:'Approve your team', text:'Operant suggests an agent for each week. Approve, swap or skip them, and only the ones you approve start writing.', view:'draft'},
  {title:'Approve what’s ready', text:'Finished drafts wait in one queue, oldest first. Approving a draft marks its task complete.', view:'queue'},
]

/* Small versions of the real screens, all using the same sample business. */
function Preview({view}) {
  if (view === 'brief') return <div className="shot">
    <h4>Business brief</h4>
    <dl>{[['Business','An online clothing store'],['Audience','Shoppers in Hyderabad'],['Goal','Find first customers'],['Channel','Direct outreach']].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  </div>
  if (view === 'plan') return <div className="shot">
    <h4>30-day plan</h4>
    <ol>{[['Customer research','Market Research'],['Offer design','Creative'],['Direct outreach','Sales'],['Results and next steps','Accounts']].map(([t,o],i) => <li key={t}><b>Week {i+1}</b><span>{t}<small>{o}</small></span></li>)}</ol>
  </div>
  if (view === 'draft') return <div className="shot">
    <h4>Customer research</h4><small>Market Research · Writing</small>
    <div className="shotBar"><i/></div>
    <p><strong>Interview questions</strong></p>
    <p>1. When did you last buy clothes online, and what made you choose that shop?</p>
    <p>2. What nearly stopped you from ordering?</p>
    <p>3. Where do you look first when you need something new?</p>
  </div>
  return <div className="shot">
    <h4>Approvals</h4><small>2 drafts ready for review</small>
    <ul>{[['Customer research','Market Research'],['Offer design','Creative']].map(([t,o]) => <li key={t}><span>{t}<small>{o}</small></span><b className="shotButton">Review draft</b></li>)}</ul>
    <p className="shotDone"><Check/> Direct outreach approved</p>
  </div>
}

export default function OperantLanding({Logo, user, onOpen, onLogin, onLogout, onDemo, onSample, onTry, enter}) {
  const [step, show] = useState(0)
  return <main className="op-landing" id="operant-top">
    <div className="hero">
      <nav className="siteNav shell" aria-label="Main">
        <a href="#operant-top" className="op-brand"><Logo/>Operant</a>
        <div className="siteLinks"><a href="#operant-workflow">How it works</a><a href="#operant-departments">Departments</a><a href="#operant-control">Your control</a></div>
        <button className="navText" onClick={user ? onLogout : onLogin}>{user ? 'Sign out' : 'Log in'}</button>
        <button className="act small" onClick={onOpen}>{user ? 'Open workspace' : 'Create workspace'}</button>
      </nav>
      <section className="heroGrid shell">
        <h1>A full office of AI employees, working on your goal.</h1>
        <div className="heroText">
          <p>Tell Operant what you’re building. It writes a 30‑day plan, gives each week to a specialist and drafts the work for you to approve.</p>
          <div className="heroActions">
            <button className="act" onClick={onOpen}>{user ? 'Open workspace' : 'Create your workspace'}</button>
            <button className="act quiet" onClick={onSample}>Build a sample plan</button>
          </div>
          <small>No account? <button className="textLink" onClick={onTry}>Meet Co-Operant in a sample business</button></small>
        </div>
        <div className="heroStage">
          <div className="officeArt" style={{backgroundImage:'url('+art+')'}} role="img" aria-label="Cutaway view of the Operant office: glass-walled departments around a central meeting room"/>
          <button className="hot sales" aria-label="Visit Sales in the sample office" onClick={() => enter('cabin1')}/>
          <button className="hot marketing" aria-label="Visit Marketing in the sample office" onClick={() => enter('cabin0')}/>
          <button className="hot ready" aria-label="See sample approvals" onClick={() => enter('approvals')}/>
        </div>
      </section>
    </div>

    <section className="workflow shell" id="operant-workflow">
      <h2>From a rough idea to finished drafts</h2>
      <div className="workflowGrid">
        <ol className="stepList">{steps.map((s, i) => <li key={s.title} className={step === i ? 'on' : ''}>
          <button aria-pressed={step === i} onClick={() => show(i)}><b>{i + 1}</b><span><strong>{s.title}</strong><span>{s.text}</span></span></button>
          <div className="stepShot"><Preview view={s.view}/></div>
        </li>)}</ol>
        <div className="stage" aria-hidden="true"><Preview key={step} view={steps[step].view}/></div>
      </div>
      <button className="textLink" onClick={onSample}>Build a plan for your own business <ArrowRight/></button>
    </section>

    <section className="departments shell" id="operant-departments">
      <div className="sectionHead"><h2>Eighteen specialists in six departments</h2><p>Every employee has one area of work. Visit a department to meet its team in the sample office.</p></div>
      <div className="deptGrid">{departments.map(({name, icon:Icon, people, work}, i) => <button key={name} onClick={() => enter('cabin' + i)}>
        <Icon/><strong>{name}</strong><span>{work}</span><small>{people}</small><ArrowRight className="go"/>
      </button>)}</div>
    </section>

    <section className="control" id="operant-control">
      <div className="shell controlGrid">
        <h2>Nothing goes out until you send it.</h2>
        <dl>
          <div><dt>Drafts stay drafts</dt><dd>Operant writes the pitch, the email or the interview guide. It doesn’t contact customers or publish anything.</dd></div>
          <div><dt>It never spends your money</dt><dd>A budget in your plan is only a limit to plan around.</dd></div>
          <div><dt>You read before you approve</dt><dd>Open the full draft, then approve it, save a copy or ask for another version.</dd></div>
          <div><dt>You know when AI is running</dt><dd>Drafts start only after you approve the agents. They use a cloud AI service, so usage charges may apply. You can stop any of them.</dd></div>
        </dl>
      </div>
    </section>

    <section className="closing shell">
      <div>
        <h2>Look around before you sign up</h2>
        <p>Walk through the sample office, or follow one task from assignment to approval. It takes about three clicks.</p>
        <div className="heroActions"><button className="act" onClick={onDemo}>Open the sample office</button><button className="act quiet" onClick={() => enter('guide')}>Follow a task</button></div>
      </div>
      <div className="closingArt" aria-hidden="true"><div style={{backgroundImage:'url('+reception+')'}}/></div>
    </section>

    <footer className="siteFooter shell">
      <a className="op-brand" href="#operant-top"><Logo/>Operant</a>
      <div className="siteLinks"><a href="#operant-workflow">How it works</a><a href="#operant-departments">Departments</a><a href="#operant-control">Your control</a></div>
      <button className="navText" onClick={onOpen}>{user ? 'Open workspace' : 'Create workspace'}</button>
    </footer>
  </main>
}
