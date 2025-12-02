import PropTypes from 'prop-types';
import React, { useState, useRef, useMemo } from 'react';
import { AiOutlineFilePdf, AiOutlineFile } from 'react-icons/ai';
import { BiPaperclip } from 'react-icons/bi';
import { FiArrowUp, FiX } from 'react-icons/fi';

import './InputBox.css';
import Toast from '../../../../src/components/toast/Toast.jsx';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';

const INPUTBOX_EVENT = 'inputbox';

const TOAST_TYPES = {
  ERROR: 'error',
  INFO: 'info',
  SUCCESS: 'success',
  WARNING: 'warning',
};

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
  isBotResponding,
  isTemporary,
  disableInput,
}) {
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [fileBase64, setFileBase64] = useState(null);
  const [hasUploadedFileInSession, setHasUploadedFileInSession] =
    useState(false);

  const [isUploadLocked, setIsUploadLocked] = useState(false);
  // const isDisabled = Boolean(disableInput) || Boolean(isBotResponding);

  /* -------------------------------------------
     NEW: Remount file input every time we reset
  ------------------------------------------- */
  const [fileInputKey, setFileInputKey] = useState(Date.now());

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: TOAST_TYPES.INFO,
  });

  const showToast = (message, type = TOAST_TYPES.ERROR) => {
    setToast({
      show: true,
      message,
      type,
    });
  };

  const handleToastClose = () => {
    setToast({ show: false, message: '', type: TOAST_TYPES.INFO });
  };

  /* -------------------------------------------
     NEW: Safe & always-present list of extensions
  ------------------------------------------- */
  const safeAllowedTypes = useMemo(() => {
    if (Array.isArray(allowedFileTypes) && allowedFileTypes.length > 0) {
      return allowedFileTypes;
    }
    // fallback so accept never becomes empty
    return ['pdf', 'doc', 'docx', 'xls', 'xlsx'];
  }, [allowedFileTypes]);

  const textareaRef = useRef(null);
  const fileRef = useRef(null);

  /* Reset Input State When Chat Mode Changes */
  React.useEffect(() => {
    setMessage('');
    setSelectedFile(null);
    setFileBase64(null);

    // NEW — enforce fresh <input type="file"> DOM node
    setFileInputKey(Date.now());

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setIsExpanded(false);
    setHasUploadedFileInSession(false);
  }, [resetInputTrigger]);

  const handleFileClick = () => {
    if (isBotResponding) {
      return;
    }

    if (fileRef.current) {
      fileRef.current.click();
    }
  };

  /* Validate + Delete old temp doc + Convert file */
  const handleFileChange = async (e) => {
    if (isBotResponding) {
      return;
    }

    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const email = user?.email || user?.username || '';
    const correlationId = generateCorrelationId();

    // Telemetry: file-selection event
    logUIEvent(
      `${correlationId} | ${email} | frontend | file selected | ${INPUTBOX_EVENT}`
    );

    if (typeof deleteTempDocBeforeUpload === 'function') {
      try {
        await deleteTempDocBeforeUpload();
      } catch (error) {
        logUIError(
          `${correlationId} | ${email} | frontend | deleteTempDocBeforeUpload error | ${INPUTBOX_EVENT} | ${error.message}`
        );
      }
    }

    const rawExt = file.name.split('.').pop() || '';
    const extension = rawExt.trim().toLowerCase();

    if (!safeAllowedTypes.includes(extension)) {
      logUIError(
        `${correlationId} | ${email} | frontend | invalid file type | ${INPUTBOX_EVENT} | .${extension}`
      );

      const allowed = safeAllowedTypes.map((x) => `.${x}`).join(', ');

      showToast(`Invalid file type. Allowed: ${allowed}`, TOAST_TYPES.ERROR);

      setFileInputKey(Date.now());
      return;
    }

    setSelectedFile(file);
    setHasUploadedFileInSession(true);

    try {
      const base64String = await fileToBase64(file);

      // Remove "data:image/png;base64,"
      const cleaned = base64String.includes(',')
        ? base64String.split(',')[1]
        : base64String;

      // Save ONLY the raw base64 part
      setFileBase64(cleaned);

      logUIEvent(
        `${correlationId} | ${email} | frontend | file upload | ${INPUTBOX_EVENT}`
      );
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | frontend | file upload error | ${INPUTBOX_EVENT} | ${error.message}`
      );
      setFileBase64(null);
    }
  };

  const removeFile = () => {
    if (isBotResponding) {
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const email = user?.email || user?.username || '';
    const correlationId = generateCorrelationId();

    logUIEvent(
      `${correlationId} | ${email} | frontend | remove file | ${INPUTBOX_EVENT}`
    );

    setSelectedFile(null);
    setFileBase64(null);
    setFileInputKey(Date.now());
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
    if (isBotResponding) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();

      if (!allowFileOnly && selectedFile && !message.trim()) {
        return;
      }

      submitMessage();
    }
  };

  const handleChange = (e) => {
    if (isBotResponding) {
      return;
    }

    setMessage(e.target.value);
    requestAnimationFrame(resizeAndSetState);
  };

  const submitMessage = () => {
    if (isBotResponding) {
      return;
    }

    // HARD BLOCK: Temporary chat must have 1 file upload before sending anything
    if (isTemporary && !hasUploadedFileInSession) {
      showToast(
        'Please upload a document before asking your question.',
        TOAST_TYPES.ERROR
      );

      return;
    }
    if (!message.trim() && !(selectedFile && allowFileOnly)) {
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const email = user?.email || user?.username || '';
    const correlationId = generateCorrelationId();

    // message or file event
    if (selectedFile) {
      logUIEvent(
        `${correlationId} | ${email} | frontend | send file | ${INPUTBOX_EVENT}`
      );
    } else {
      logUIEvent(
        `${correlationId} | ${email} | frontend | send message | ${INPUTBOX_EVENT}`
      );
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

    // If temporary chat, only clear the message (already done above)
    if (isTemporary) {
      setIsUploadLocked(true); // lock the file once upload starts
      return;
    }

    // Normal chat → Clear attachments
    setSelectedFile(null);
    setFileBase64(null);
    setFileInputKey(Date.now());

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      setIsExpanded(false);
    }
  };

  const acceptString = safeAllowedTypes.map((ext) => `.${ext}`).join(',');

  return (
    <div
      className={`chatWindow_inputBoxMainContainer ${
        isBotResponding || disableInput ? 'inputDisabled' : ''
      }`}
    >
      <div className="chatWindow_verticalDivider" />

      <div className="chatWindow_rightInputSection">
        {/* NEW: key={fileInputKey} ensures browser always respects accept */}
        <input
          accept={acceptString}
          disabled={isBotResponding || disableInput}
          key={fileInputKey}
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

            {!isUploadLocked && (
              <button
                aria-label="Remove file"
                className="chatWindow_fileRemoveButton"
                disabled={isBotResponding || disableInput}
                type="button"
                onClick={removeFile}
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        )}

        <div
          className={`chatWindow_inputBoxDiv ${
            isExpanded ? 'expanded' : ''
          } ${isBotResponding ? 'disabledState' : ''}`}
        >
          <button
            className="chatWindow_inputBoxUploadDocButton"
            disabled={isBotResponding || disableInput}
            title="Attach a file"
            type="button"
            onClick={handleFileClick}
          >
            <BiPaperclip size={18} />
          </button>

          <textarea
            className="chatWindow_UserInputBox"
            disabled={isBotResponding || disableInput}
            placeholder={
              isBotResponding
                ? 'Please wait, bot is responding...'
                : 'Ask Anything'
            }
            ref={textareaRef}
            rows={1}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
          />

          <button
            className="chatWindow_UserInputSendQueryButton"
            disabled={
              isBotResponding ||
              // Temporary chat: you cannot send until a file is uploaded at least once
              (isTemporary && !hasUploadedFileInSession) ||
              // Normal input: block only if both text and file are empty
              (!isTemporary &&
                !message.trim() &&
                (!selectedFile || !allowFileOnly)) ||
              // Temporary chat: if sending with no file AND no message
              (isTemporary && !message.trim() && !selectedFile)
            }
            title="Send"
            type="button"
            onClick={submitMessage}
          >
            <FiArrowUp size={16} />
          </button>
        </div>
      </div>
      <Toast
        message={toast.message}
        show={toast.show}
        type={toast.type}
        onClose={handleToastClose}
      />
    </div>
  );
}

InputBox.propTypes = {
  onSend: PropTypes.func.isRequired,
  resetInputTrigger: PropTypes.any,
  allowFileOnly: PropTypes.bool,
  allowedFileTypes: PropTypes.array,
  deleteTempDocBeforeUpload: PropTypes.func,
  isBotResponding: PropTypes.bool,
  isTemporary: PropTypes.bool.isRequired,
  disableInput: PropTypes.bool,
};
