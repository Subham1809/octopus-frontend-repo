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

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

/* -----------------------------------------------------
   Move fileToBase64 to outer scope (unicorn rule)
------------------------------------------------------ */
async function compressImageIfNeeded(file, options = {}) {
  const {
    maxSizeMB = 1.8,
    maxWidth = 1600,
    maxHeight = 1600,
    quality = 0.78,
  } = options;

  if (!file.type.startsWith('image/')) {
    return file;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    // ── Reader events ───────────────────────────────────────
    reader.addEventListener(
      'load',
      () => {
        img.src = reader.result;
      },
      { once: true }
    );

    reader.addEventListener(
      'error',
      () => {
        reject(new Error('FileReader failed'));
      },
      { once: true }
    );

    // ── Image events ────────────────────────────────────────
    img.addEventListener(
      'load',
      () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        let { width, height } = img;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Canvas toBlob failed'));
              return;
            }

            const finalSizeMB = blob.size / 1024 / 1024;
            if (finalSizeMB > maxSizeMB) {
              console.warn(
                `Compressed image is ${finalSizeMB.toFixed(2)} MB (over target)`
              );
            }

            const compressedFile = new File(
              [blob],
              file.name.replace(/\.(png|webp|jpeg|jpg)$/i, '.jpg'),
              { type: 'image/jpeg', lastModified: Date.now() }
            );

            resolve(compressedFile);
          },
          'image/jpeg',
          quality
        );
      },
      { once: true }
    );

    img.addEventListener(
      'error',
      () => {
        reject(new Error('Image failed to load'));
      },
      { once: true }
    );

    // Start reading
    reader.readAsDataURL(file);
  });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener('load', () => {
      resolve(reader.result);
    });

    reader.addEventListener('error', () => {
      reject(new Error('Failed to read file as Base64'));
    });

    reader.readAsDataURL(file);
  });
}

async function validateAndConvertFile(file, allowedTypes) {
  const rawExt = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isValid = allowedTypes.includes(rawExt);

  let cleanedBase64 = null;

  if (isValid) {
    const base64 = await fileToBase64(file);
    cleanedBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
  }

  return { isValid, ext: rawExt, cleanedBase64 };
}

function canSendMessage({
  isTemp,
  hasUploadedFile,
  message,
  selectedFile,
  allowFileOnly,
}) {
  if (isTemp && !hasUploadedFile) {
    return { ok: false, reason: 'uploadRequired' };
  }
  if (!message.trim() && !(selectedFile && allowFileOnly)) {
    return { ok: false };
  }
  return { ok: true };
}

function validateBeforeSendHelper({
  isBotResponding,
  isTemporary,
  hasUploadedFileInSession,
  message,
  selectedFile,
  allowFileOnly,
}) {
  if (isBotResponding) {
    return { ok: false };
  }

  return canSendMessage({
    isTemp: isTemporary,
    hasUploadedFile: hasUploadedFileInSession,
    message,
    selectedFile,
    allowFileOnly,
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
  const isTempInputDisabled = isTemporary && !hasUploadedFileInSession;
  const MAX_CHAR_LIMIT = 500;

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

  const getPlaceholderText = () => {
    if (isTempInputDisabled) {
      return 'Upload a document to start asking questions';
    }
    if (isBotResponding) {
      return 'Please wait, bot is responding...';
    }
    return 'Ask Anything';
  };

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

    // 1. Early size check — applies to all files
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast(
        'File size exceeds 2 MB. Please upload a smaller file.',
        TOAST_TYPES.ERROR
      );

      logUIError(
        `${correlationId} | ${email} | FE | file size exceeded | ${INPUTBOX_EVENT} | ${file.size}`
      );

      setFileInputKey(Date.now());
      return;
    }

    logUIEvent(
      `${correlationId} | ${email} | FE | file selected | ${INPUTBOX_EVENT}`
    );

    let fileToUse = file;
    // 2. Compress only if it's an image
    if (file.type.startsWith('image/')) {
      try {
        // showToast('Processing image...', TOAST_TYPES.INFO);

        fileToUse = await compressImageIfNeeded(file, {
          maxSizeMB: 1.8,
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.78,
        });

        // Final safety check after compression
        if (fileToUse.size > MAX_FILE_SIZE_BYTES) {
          showToast(
            'Image is still too large after compression. Try a smaller file.',
            TOAST_TYPES.ERROR
          );
          setFileInputKey(Date.now());
          return;
        }
      } catch (error) {
        console.error('Image compression failed:', error);
        showToast(
          'Could not compress image — using original',
          TOAST_TYPES.WARNING
        );
        // → fallback: continue with original file
      }
    }

    // 3. Delete previous temp document if needed
    if (typeof deleteTempDocBeforeUpload === 'function') {
      try {
        await deleteTempDocBeforeUpload();
      } catch (error) {
        logUIError(
          `${correlationId} | ${email} | FE | deleteTempDocBeforeUpload error | ${INPUTBOX_EVENT} | ${error.message}`
        );
      }
    }

    // 4. Validate the (possibly compressed) file
    const { isValid, cleanedBase64, ext } = await validateAndConvertFile(
      fileToUse,
      safeAllowedTypes
    );

    if (!isValid) {
      const allowed = safeAllowedTypes.map((t) => `.${t}`).join(', ');
      showToast(`Invalid file type. Allowed: ${allowed}`, TOAST_TYPES.ERROR);

      logUIError(
        `${correlationId} | ${email} | FE | invalid file type | ${INPUTBOX_EVENT} | .${ext}`
      );

      setFileInputKey(Date.now());
      return;
    }

    // 5. Store result
    setSelectedFile(fileToUse);
    setHasUploadedFileInSession(true);
    setFileBase64(cleanedBase64);

    logUIEvent(
      `${correlationId} | ${email} | FE | file upload | ${INPUTBOX_EVENT}`
    );
  };
  const removeFile = () => {
    if (isBotResponding) {
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const email = user?.email || user?.username || '';
    const correlationId = generateCorrelationId();

    logUIEvent(
      `${correlationId} | ${email} | FE | remove file | ${INPUTBOX_EVENT}`
    );

    setSelectedFile(null);
    setFileBase64(null);
    setHasUploadedFileInSession(false);
    setFileInputKey(Date.now());
  };

  const resizeAndSetState = React.useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) {
      return;
    }
    const MAX_HEIGHT = 200;

    ta.style.height = 'auto';

    const scrollH = ta.scrollHeight;
    const capped = Math.min(scrollH, MAX_HEIGHT);

    ta.style.height = `${capped}px`;

    // expanded only while growing, not while scrolling
    setIsExpanded(scrollH <= MAX_HEIGHT && scrollH > 36);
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

    const nextValue = e.target.value;

    // hard stop at 500 chars
    if (nextValue.length > MAX_CHAR_LIMIT) {
      return;
    }

    setMessage(nextValue);
    requestAnimationFrame(resizeAndSetState);
  };

  const submitMessage = () => {
    const validation = validateBeforeSendHelper({
      isBotResponding,
      isTemporary,
      hasUploadedFileInSession,
      message,
      selectedFile,
      allowFileOnly,
    });

    if (!validation.ok) {
      if (validation.reason === 'uploadRequired') {
        showToast(
          'Please upload a document before asking your question.',
          TOAST_TYPES.ERROR
        );
      }
      return;
    }

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const email = user?.email || user?.username || '';
    const correlationId = generateCorrelationId();

    selectedFile
      ? logUIEvent(
          `${correlationId} | ${email} | FE | send file | ${INPUTBOX_EVENT}`
        )
      : logUIEvent(
          `${correlationId} | ${email} | FE | send message | ${INPUTBOX_EVENT}`
        );

    if (isTemporary) {
      logUIEvent(
        `${correlationId} | ${email} | frontend | Temp send message | ${INPUTBOX_EVENT}`
      );
    } else {
      logUIEvent(
        `${correlationId} | ${email} | frontend | Non-Temp send message | ${INPUTBOX_EVENT}`
      );
    }

    onSend?.({
      text: message.trim(),
      file: selectedFile
        ? {
            name: selectedFile.name,
            type: selectedFile.type,
            base64: fileBase64,
          }
        : null,
    });

    setMessage('');

    if (isTemporary) {
      setIsUploadLocked(true);
      return;
    }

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
            disabled={isBotResponding || disableInput || isTempInputDisabled}
            maxLength={MAX_CHAR_LIMIT}
            placeholder={getPlaceholderText()}
            ref={textareaRef}
            rows={1}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
          />

          <div
            className={`chatWindow_charCounter ${
              message.length === MAX_CHAR_LIMIT ? 'limitReached' : ''
            }`}
          >
            {message.length}/{MAX_CHAR_LIMIT}
          </div>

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
