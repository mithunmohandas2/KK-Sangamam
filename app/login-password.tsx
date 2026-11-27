"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export default function LoginPassword() {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const action = visible ? "Hide password" : "Show password";

  return (
    <div className="password-field">
      <label htmlFor="login-password">Password</label>
      <div className="password-control">
        <input id="login-password" name="password" type={visible ? "text" : "password"}
          required autoComplete="current-password" spellCheck={false} autoCapitalize="none" />
        <button type="button" className="password-toggle" aria-label={action}
          title={action} aria-controls="login-password" onClick={() => setVisible(!visible)}>
          <Icon size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
