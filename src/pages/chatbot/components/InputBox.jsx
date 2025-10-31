// External imports: per eslint-plugin-import/order, place prop-types before React for consistent grouping.
// eslint-disable-next-line import/order
import PropTypes from 'prop-types';
import React, { useState, useRef } from 'react';
// Icons (group from same library together before importing from other libraries)
import { AiOutlineFilePdf, AiOutlineFile } from 'react-icons/ai';
import { BiPaperclip } from 'react-icons/bi';
import { FiArrowUp, FiX } from 'react-icons/fi';

import './InputBox.css';

export default function InputBox({ onSend }) {
  // Local component state
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Removed unused `toggleOn` state to satisfy `no-unused-vars` rule.
  // If needed later, it can be reintroduced with actual usage.

  const textareaRef = useRef(null);
  const fileRef = useRef(null);

  // Trigger hidden file input when paperclip icon is clicked
  const handleFileClick = () => {
    fileRef.current?.click();
  };

  // Set selected file in state when user picks one
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  // Remove selected file and clear file input value
  const removeFile = () => {
    setSelectedFile(null);
    if (fileRef.current) {
      fileRef.current.value = null;
    }
  };

  // Resize textarea dynamically and adjust expanded state based on line count
  const resizeAndSetState = React.useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) {
      return;
    }

    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;

    const cs = globalThis.getComputedStyle(ta);
    const lineHeight = Number.parseInt(cs.lineHeight, 10) || 20;
    const lines = Math.max(1, Math.floor(ta.scrollHeight / lineHeight));

    setIsExpanded(lines > 1);
  }, []);
  // Update message state and trigger textarea resize
  const handleChange = (e) => {
    setMessage(e.target.value);
    requestAnimationFrame(resizeAndSetState);
  };

  // Submit message on Enter (without Shift)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  // Send message and/or file to parent via onSend callback
  const submitMessage = () => {
    if (!message.trim() && !selectedFile) {
      return;
    }

    if (typeof onSend === 'function') {
      onSend({ text: message.trim(), file: selectedFile || null });
    }

    // Reset input state
    setMessage('');
    setSelectedFile(null);
    if (fileRef.current) {
      fileRef.current.value = null;
    }

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      setIsExpanded(false);
    }
  };

  return (
    <div className="chatWindow_inputBoxMainContainer">
      {/* Vertical divider for UI separation */}
      <div className="chatWindow_verticalDivider" />

      {/* Main right-side input section */}
      <div className="chatWindow_rightInputSection">
        {/* Hidden file input for attachments */}
        <input
          accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
          ref={fileRef}
          style={{ display: 'none' }}
          type="file"
          onChange={handleFileChange}
        />

        {/* Container to hold file preview above the input */}
        {selectedFile && (
          <div className="ChatWindow_filePreview chatWindow_filePreviewTop">
            <div className="chatWindow_fileUploadIcon">
              {selectedFile.type === 'application/pdf' ? (
                <AiOutlineFilePdf size={16} />
              ) : (
                <AiOutlineFile size={16} />
              )}
            </div>
            <div className="chatWindow_fileName" title={selectedFile.name}>
              {selectedFile.name}
            </div>
            <button
              aria-label="Remove file"
              className="chatWindow_fileRemoveButton"
              type="button"
              onClick={removeFile}
            >
              <FiX size={14} />
            </button>
          </div>
        )}

        {/* Input + send button container */}
        <div
          className={`chatWindow_inputBoxDiv ${isExpanded ? 'expanded' : ''}`}
        >
          <button
            className="chatWindow_inputBoxUploadDocButton"
            title="Attach a file"
            type="button"
            onClick={handleFileClick}
          >
            <BiPaperclip size={18} />
          </button>

          <textarea
            className="chatWindow_UserInputBox"
            placeholder="Ask Anything"
            ref={textareaRef}
            rows={1}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
          />

          <button
            className="chatWindow_UserInputSendQueryButton"
            disabled={!message.trim() && !selectedFile}
            title="Send"
            type="button"
            onClick={submitMessage}
          >
            <FiArrowUp size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// Prop validation ensures the parent passes correct prop types
InputBox.propTypes = {
  onSend: PropTypes.func.isRequired,
};
