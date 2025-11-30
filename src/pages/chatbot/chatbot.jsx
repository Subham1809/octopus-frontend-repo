import PropTypes from 'prop-types';
import React from 'react';

import ChatWindow from './components/chatwindow.jsx';
import '../../App.css';

const Chatbot = ({ chatUserEmail }) => {
  return (
    <div className="chat-wrapper">
      <ChatWindow targetEmail={chatUserEmail} />
    </div>
  );
};

Chatbot.propTypes = {
  chatUserEmail: PropTypes.string,
};
export default Chatbot;
