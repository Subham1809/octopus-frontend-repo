import PropTypes from 'prop-types';
import React from 'react';

import ChatWindow from './components/chatwindow.jsx';
import '../../App.css';

const Chatbot = ({ previewUser, setPreviewUser }) => {
  return (
    <div className="chat-wrapper">
      {' '}
      <ChatWindow
        previewUser={previewUser}
        previewUserEmail={previewUser?.email || null}
        setPreviewUser={setPreviewUser}
      />{' '}
    </div>
  );
};
Chatbot.propTypes = {
  previewUser: PropTypes.object,
  setPreviewUser: PropTypes.func,
};
export default Chatbot;
