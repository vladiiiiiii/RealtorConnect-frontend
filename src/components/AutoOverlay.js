import React, { useState } from 'react';
import Login from './Login';

const AuthOverlay = () => {
  const [showLogin, setShowLogin] = useState(false);

  const handleLoginOpen = () => setShowLogin(true);
  const handleLoginClose = () => setShowLogin(false);

  return (
    <div>
      <button onClick={handleLoginOpen}>Войти</button>
      <Login show={showLogin} handleClose={handleLoginClose} />
    </div>
  );
};

export default AuthOverlay;