import PropTypes from 'prop-types';
import React, { useState } from 'react';

import ChatWindow from './components/chatwindow.jsx';
import '../../App.css';

const Chatbot = ({ previewUser, setPreviewUser }) => {
  const [chatResetKey, setChatResetKey] = useState(0);

  return (
    <div className="chat-wrapper">
      {' '}
      <ChatWindow
        key={chatResetKey}
        previewUser={previewUser}
        previewUserEmail={previewUser?.email || null}
        setPreviewUser={setPreviewUser}
        setChatResetKey={setChatResetKey}
      />{' '}
    </div>
  );
};
Chatbot.propTypes = {
  previewUser: PropTypes.object,
  setPreviewUser: PropTypes.func,
};
export default Chatbot;
