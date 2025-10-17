import React from 'react';

import ChatWindow from './components/chatwindow.jsx';
import '../../App.css';

const Chatbot = () => {
  return (
    <div className="chat-wrapper">
      <ChatWindow />
    </div>
  );
};

export default Chatbot;
