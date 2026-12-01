
(function () {
  const script = document.currentScript;

  if (!script) {
    console.error("Voxora: Unable to identify the embed script.");
    return;
  }

  const publicId = script.dataset.agentId;
  const baseUrl = new URL(script.src).origin;

  if (!publicId) {
    console.error("Voxora: Missing data-agent-id attribute.");
    return;
  }

  // Prevent duplicate widget initialization.
  if (document.getElementById("voxora-widget-root")) {
    return;
  }

  const root = document.createElement("div");
  root.id = "voxora-widget-root";

  const shadow = root.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
    }

    .launcher {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 2147483647;
      width: 60px;
      height: 60px;
      border: none;
      border-radius: 50%;
      background: #171717;
      color: white;
      font-size: 25px;
      cursor: pointer;
      box-shadow: 0 4px 18px rgba(0,0,0,.25);
    }

    .launcher:hover {
      background: #303030;
    }

    .panel {
      position: fixed;
      right: 24px;
      bottom: 96px;
      z-index: 2147483647;
      width: 390px;
      height: 600px;
      max-height: calc(100vh - 120px);
      max-width: calc(100vw - 32px);
      background: white;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 8px 35px rgba(0,0,0,.22);
      display: none;
    }

    .panel.open {
      display: block;
    }

    .panel iframe {
      width: 100%;
      height: 100%;
      border: none;
    }

    @media (max-width: 480px) {
      .panel {
        right: 12px;
        bottom: 84px;
        width: calc(100vw - 24px);
        height: calc(100vh - 110px);
        max-width: none;
      }

      .launcher {
        right: 16px;
        bottom: 16px;
      }
    }
  `;

  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.type = "button";
  launcher.textContent = "✦";
  launcher.setAttribute("aria-label", "Open Voxora assistant");
  launcher.setAttribute("aria-expanded", "false");

  const panel = document.createElement("div");
  panel.className = "panel";

  const iframe = document.createElement("iframe");
  iframe.title = "Voxora AI Assistant";
  iframe.allow = "microphone";
  iframe.src = `${baseUrl}/chat/${encodeURIComponent(publicId)}?embed=1`;

  panel.appendChild(iframe);
  shadow.append(style, panel, launcher);
  document.body.appendChild(root);

  launcher.addEventListener("click", function () {
    const isOpen = panel.classList.toggle("open");

    launcher.textContent = isOpen ? "×" : "✦";
    launcher.setAttribute("aria-expanded", String(isOpen));
  });
})();
