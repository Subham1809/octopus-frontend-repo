// External imports: per eslint-plugin-import/order, place prop-types before React for consistent grouping.
// eslint-disable-next-line import/order
import PropTypes from 'prop-types';
import React, { useState, useRef } from 'react';
// Icons (group from same library together before importing from other libraries)
import { AiOutlineFilePdf, AiOutlineFile } from 'react-icons/ai';
import { BiPaperclip } from 'react-icons/bi';
import { FiArrowUp, FiX } from 'react-icons/fi';

import './InputBox.css';

/* -----------------------------------------------------
   Move fileToBase64 to outer scope (unicorn rule)
------------------------------------------------------ */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener('load', () => {
      resolve(reader.result);
    });

    reader.addEventListener('error', (error) => {
      reject(error);
    });

    reader.readAsDataURL(file);
  });
}

export default function InputBox({
  onSend,
  resetInputTrigger,
  allowFileOnly,
  allowedFileTypes,
  deleteTempDocBeforeUpload,
}) {
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [fileBase64, setFileBase64] = useState(null);

  // Safe list
  const safeAllowedTypes = Array.isArray(allowedFileTypes)
    ? allowedFileTypes
    : [];

  const textareaRef = useRef(null);
  const fileRef = useRef(null);

  /* Reset Input State When Chat Mode Changes */
  React.useEffect(() => {
    setMessage('');
    setSelectedFile(null);
    setFileBase64(null);

    if (fileRef.current) {
      fileRef.current.value = null;
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setIsExpanded(false);
  }, [resetInputTrigger]);

  const handleFileClick = () => {
    if (fileRef.current) {
      fileRef.current.click();
    }
  };

  /* Validate + Delete old temp doc + Convert file */
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    if (typeof deleteTempDocBeforeUpload === 'function') {
      try {
        await deleteTempDocBeforeUpload();
      } catch (error) {
        console.error('deleteTempDocBeforeUpload failed:', error);
      }
    }

    const extension = file.name.split('.').pop().toLowerCase();

    if (!safeAllowedTypes.includes(extension)) {
      alert(
        `Invalid file type.\nAllowed: ${safeAllowedTypes
          .map((x) => `.${x}`)
          .join(', ')}`
      );
      if (fileRef.current) {
        fileRef.current.value = null;
      }
      return;
    }

    setSelectedFile(file);

    try {
      const base64String = await fileToBase64(file);
      setFileBase64(base64String);
    } catch (error) {
      console.error('Error converting file to base64:', error);
      setFileBase64(null);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setFileBase64(null);

    if (fileRef.current) {
      fileRef.current.value = null;
    }
  };

  const resizeAndSetState = React.useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) {
      return;
    }

    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;

    const cs = window.getComputedStyle(ta);
    const lineHeight = Number.parseInt(cs.lineHeight, 10) || 20;

    const lines = Math.max(1, Math.floor(ta.scrollHeight / lineHeight));
    setIsExpanded(lines > 1);
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();

      if (!allowFileOnly && selectedFile && !message.trim()) {
        return;
      }

      submitMessage();
    }
  };

  const handleChange = (e) => {
    setMessage(e.target.value);
    requestAnimationFrame(resizeAndSetState);
  };

  const submitMessage = () => {
    if (!message.trim() && !(selectedFile && allowFileOnly)) {
      return;
    }

    if (typeof onSend === 'function') {
      onSend({
        text: message.trim(),
        file: selectedFile
          ? {
              name: selectedFile.name,
              type: selectedFile.type,
              base64: fileBase64,
            }
          : null,
      });
    }

    setMessage('');
    setSelectedFile(null);
    setFileBase64(null);

    if (fileRef.current) {
      fileRef.current.value = null;
    }

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      setIsExpanded(false);
    }
  };

  const acceptString = safeAllowedTypes.map((ext) => `.${ext}`).join(',');

  return (
    <div className="chatWindow_inputBoxMainContainer">
      <div className="chatWindow_verticalDivider" />

      <div className="chatWindow_rightInputSection">
        <input
          accept={acceptString}
          ref={fileRef}
          style={{ display: 'none' }}
          type="file"
          onChange={handleFileChange}
        />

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
            title="Send"
            type="button"
            onClick={submitMessage}
            disabled={!message.trim() && (!selectedFile || !allowFileOnly)}
          >
            <FiArrowUp size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

InputBox.propTypes = {
  onSend: PropTypes.func.isRequired,
  resetInputTrigger: PropTypes.any,
  allowFileOnly: PropTypes.bool,
  allowedFileTypes: PropTypes.array,
  deleteTempDocBeforeUpload: PropTypes.func,
};
