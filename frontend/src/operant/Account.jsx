import React,{useState} from 'react'
import {Eye,EyeOff,Check} from 'lucide-react'
import reception from './reception.jpg?inline'
import executive from './executive.jpg?inline'
import './account.css'

export default function Account({mode,brand,auth,leave,submit,error,busy}){
 const login=mode==='login', setup=mode==='setup'
 const [visible,reveal]=useState(false),[help,explain]=useState(false)
 return <main className={'accountPage '+mode}>
  <div className="accountTop">
    {brand}
    {!setup&&<span>{login?'Don’t have an account?':'Already have an account?'}</span>}
    <button disabled={busy} onClick={()=>setup?leave():auth(login?'signup':'login')}>{setup?'Sign out':login?'Create one':'Log in'}</button>
  </div>
  <div className="accountGrid">
    <form onSubmit={submit}>
      <h1>{login?'Welcome back':setup?'Name your workspace':'Create your account'}</h1>
      <p className="lead">{login?'Log in to see what your team has ready.':setup?'You can add more projects later.':'Next, you’ll answer four to six questions and get a 30‑day plan.'}</p>
      {setup?<><label htmlFor="company">Workspace name</label>
      <input id="company" required pattern=".*\S.*" name="company" placeholder="Studio North" maxLength={48} autoComplete="organization"/>
      <label htmlFor="first">First project</label><select name="first" id="first"><option>Plan a product launch</option><option>Review incoming leads</option><option>Prepare a budget</option></select></>:<>
      <label htmlFor="workEmail">Work email</label>
      <input name="email" id="workEmail" required type="email" autoComplete="username" placeholder="you@company.com"/>
      <div className="passHead"><label htmlFor="pass">Password</label>
      {login&&<button type="button" aria-expanded={help} onClick={()=>explain(!help)}>Forgot your password?</button>}</div>
      <div className="passEntry"><input id="pass" name="password" required minLength={login?undefined:12} maxLength={256} type={visible?'text':'password'} autoComplete={login?'current-password':'new-password'} placeholder={login?'Enter your password':'At least 12 characters'}/>
      <button type="button" onClick={()=>reveal(!visible)} aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff/>:<Eye/>}</button></div>
      {help&&<p role="status">This copy of Operant runs on your computer and can’t email a reset link. Check the passwords saved in your browser, or <a href="#demo">look around the sample office</a>.</p>}
      </>}
      {error&&<p role="alert">{error}</p>}
      <button className="accountSubmit" disabled={busy}>{busy?'One moment…':setup?'Open workspace':login?'Log in':'Create account'}</button>
    </form>
    <div className="accountVisual">
      <div aria-hidden="true" className="accountArt" style={{backgroundImage:'url('+(login?executive:reception)+')'}}/>
      {!login&&<div className="accountSteps"><span className="done">{setup?<Check size={18}/>:1}</span>Your account<i/><span className={setup?'done':''}>2</span>Your workspace</div>}
    </div>
  </div>
 </main>
}
