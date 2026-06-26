(function () {
  "use strict";

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const UNSUPPORTED_MESSAGE =
    "お使いのブラウザは Web Speech API に対応していません。Google Chrome の最新版をご利用ください。";

  function isSupported() {
    return Boolean(SpeechRecognition);
  }

  function getUnsupportedMessage() {
    return UNSUPPORTED_MESSAGE;
  }

  function createRecognizer({ onResult, onError, onEnd }) {
    if (!isSupported()) {
      throw new Error(UNSUPPORTED_MESSAGE);
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "ja-JP";
    recognition.continuous = true;
    recognition.interimResults = true;

    let running = false;
    let shouldRestart = false;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (!text) {
          continue;
        }
        onResult({
          text,
          isFinal: result.isFinal,
        });
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") {
        return;
      }
      onError(event.error);
    };

    recognition.onend = () => {
      if (shouldRestart && running) {
        try {
          recognition.start();
        } catch (_error) {
          running = false;
          shouldRestart = false;
          onEnd();
        }
        return;
      }
      running = false;
      onEnd();
    };

    return {
      start() {
        shouldRestart = true;
        if (running) {
          return;
        }
        running = true;
        recognition.start();
      },
      stop() {
        shouldRestart = false;
        running = false;
        recognition.stop();
      },
      isRunning() {
        return running;
      },
    };
  }

  function mapErrorMessage(errorCode) {
    switch (errorCode) {
      case "not-allowed":
      case "service-not-allowed":
        return "マイクの使用が許可されていません。ブラウザの設定でマイクを許可してから再度お試しください。";
      case "no-speech":
        return "音声が検出されませんでした。マイクに向かって話してください。";
      case "audio-capture":
        return "マイクが利用できません。接続とブラウザの設定を確認してください。";
      case "network":
        return "音声認識にネットワーク接続が必要です。接続を確認してください。";
      default:
        return "音声認識でエラーが発生しました。ページを再読み込みして再度お試しください。";
    }
  }

  window.SpeechModule = {
    isSupported,
    getUnsupportedMessage,
    createRecognizer,
    mapErrorMessage,
  };
})();
