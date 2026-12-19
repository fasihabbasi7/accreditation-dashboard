"use client";
import { useRef, useState } from "react";
import { login } from "@/app/actions";
import Icon from "./Icons";

const ROLES = [["QA Director", "director@bu.demo", "shield"], ["Campus QEC", "qec.isb@bu.demo", "building"], ["Head of Dept.", "hod.cs@bu.demo", "cap"], ["Viewer", "viewer@bu.demo", "eye"]];
/** Sign-in form. Choosing a demo role fills in its email and password. */
export default function LoginForm() {
  const [role, setRole] = useState(""), email = useRef<HTMLInputElement>(null), pw = useRef<HTMLInputElement>(null);
  return (
    <>
      <form action={login} className="space-y-4">
        <div><label className="label" htmlFor="email">University email</label><div className="field"><Icon name="mail" /><input id="email" name="email" type="email" autoComplete="username" className="input" ref={email} onChange={() => setRole("")} placeholder="name@bahria.edu.pk" /></div></div>
        <div><label className="label" htmlFor="password">Password</label><div className="field"><Icon name="lock" /><input id="password" name="password" type="password" autoComplete="current-password" className="input" ref={pw} /></div></div>
        <button className="btn btn-big">Sign in</button>
      </form>
      <p className="mt-7 mb-3 text-[13.5px] text-mute">Demo: choose a role to fill in the form.</p>
      <div className="grid grid-cols-2 gap-2.5">{ROLES.map(([name, mail, icon]) => (
        <button key={mail} type="button" className="role" aria-pressed={role === mail} onClick={() => { email.current!.value = mail; pw.current!.value = "demo123"; setRole(mail); }}><span className="tile"><Icon name={icon} size={18} /></span><b>{name}</b></button>))}</div>
    </>
  );
}
