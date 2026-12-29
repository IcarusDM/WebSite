import { artwork } from "./release";
import React, { useState, useRef, useEffect } from "react";
import {
  Plus,
  ArrowUp,
  ChevronDown,
  CodeXml,
  Image,
  Lightbulb,
  ChartNoAxesCombined,
  Check,
  X,
  FileText,
  Trash2,
  PanelLeft,
  SquarePen,
} from "lucide-react";

function ModelIcon({ model }) {
  if (model.includes("Claude")) return <span className="claude">✳</span>;
  if (model.includes("Gemini")) return <span className="gemini">✦</span>;
  if (!model.includes("GPT"))
    return <img src={artwork("icarus")} width="18" alt="" />;
  return (
    <svg
      viewBox="0 0 32 32"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + 60 * i + " 16 16)"}
          d="M11.3 18.7V9.3l8.3-4.8a6.85 6.85 0 0 1 10 7.8"
        />
      ))}
    </svg>
  );
}
const icons = {
  code: CodeXml,
  image: Image,
  idea: Lightbulb,
  chart: ChartNoAxesCombined,
};
export function Composer({ site, send, landing = false }) {
  const [input, setInput] = useState("");
  const [model, setModel] = useState(site.models[0]);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const area = useRef(null),
    picker = useRef(null);
  useEffect(() => {
    function close(event) {
      if (!event.target.closest(".selector")) setOpen(false);
    }
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  async function attach(e) {
    const item = e.target.files[0];
    if (!item) return;
    e.target.value = "";
    if (item.size > 50000 || !/\.(txt|md|csv|json)$/i.test(item.name))
      return setError("Choose a TXT, MD, CSV or JSON file up to 50 KB.");
    setError("");
    setFile({ name: item.name, text: await item.text() });
    area.current.focus();
  }
  function submit() {
    if (!input.trim()) {
      area.current.focus();
      return;
    }
    send({ prompt: input.trim(), model, file });
    setInput("");
    setFile(null);
    setError("");
  }
  return (
    <div className="interaction">
      <div
        className="composer"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {file && (
          <button className="attachment" onClick={() => setFile(null)}>
            <FileText size={16} />
            {file.name}
            <X size={15} />
          </button>
        )}
        {error && (
          <button className="error" onClick={() => setError("")}>
            {error} ×
          </button>
        )}
        <textarea
          ref={area}
          aria-label="Message"
          value={input}
          placeholder={site.placeholder}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="tools">
          <input
            type="file"
            ref={picker}
            hidden
            accept=".txt,.md,.csv,.json"
            onChange={attach}
          />
          <button
            className="attach"
            title="Attach text file"
            aria-label="Attach text file"
            onClick={() => picker.current.click()}
          >
            <Plus size={20} />
          </button>
          <div className="selector">
            <button
              aria-expanded={open}
              className="model"
              onClick={() => setOpen(!open)}
            >
              <ModelIcon model={model} />
              {model}
              <ChevronDown size={15} />
            </button>
            {open && (
              <div className="popover">
                {site.models.map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setOpen(false);
                      setModel(m);
                      area.current.focus();
                    }}
                  >
                    <ModelIcon model={m} />
                    {m}
                    {m === model && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="send" onClick={submit} aria-label="Send message">
            <ArrowUp size={22} />
          </button>
        </div>
      </div>
      {landing && (
        <div className="suggestions">
          {site.suggestions.map(({ label, icon, prompt }) => {
            const Icon = icons[icon] || Lightbulb;
            return (
              <button
                key={label}
                className={icon}
                onClick={() => {
                  setInput(prompt);
                  area.current.focus();
                }}
              >
                <Icon size={17} />
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function answer({ prompt, file }) {
  if (file)
    return (
      "I found " +
      file.name +
      " (" +
      file.text.length +
      " characters). Here’s the opening excerpt:\n\n" +
      file.text.slice(0, 420)
    );
  if (/code|array|javascript/i.test(prompt))
    return "A Set keeps the first occurrence of each value. Spread it back into an array to preserve the original order.\n\nconst unique = values => [...new Set(values)]\n\nunique([1, 2, 2, 3])  // [1, 2, 3]";
  if (/image|floating city/i.test(prompt))
    return "A city of white stone and hanging gardens floats above a sea of clouds. Tiny airships drift between towers in violet evening light. Wide-angle composition, soft atmospheric haze, delicate architectural detail.";
  if (/idea|brainstorm/i.test(prompt))
    return "Three ideas to explore\n\n1. A release writer that turns merged changes into a changelog.\n2. A shared prompt library with version history.\n3. A documentation assistant that links answers to source files.";
  if (/data|retention/i.test(prompt))
    return "Group users by their first active week. Count how many return the next week and divide by the original group size. For example, 60 returning users out of 100 gives you 60% week-one retention.";
  return "Thanks for trying Icarus. This preview uses sample responses. Try asking for a JavaScript example, brainstorming product ideas, or attaching a Markdown file to preview its contents.";
}

export function Chat({ site, threads, id, update, go }) {
  const [show, setShow] = useState(false);
  const current = threads.find((t) => t.id === id);
  const scroll = useRef(null);
  useEffect(() => {
    scroll.current.scrollTop = scroll.current.scrollHeight;
    setShow(false);
  }, [current]);
  return (
    <div className={"workspace " + (show ? "expanded" : "")}>
      <aside>
        <button
          className="new"
          onClick={() => {
            go("/chat");
            setShow(false);
          }}
        >
          <SquarePen size={17} />
          New chat
        </button>
        {threads.map((t) => (
          <div
            className={"thread " + (t === current ? "active" : "")}
            key={t.id}
          >
            <button onClick={() => go("/chat/" + t.id)}>
              {t.messages[0].prompt}
            </button>
            <button
              aria-label="Delete chat"
              onClick={() => {
                update(threads.filter((v) => v !== t));
                if (current === t) go("/chat");
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </aside>
      <main className="conversation">
        <button className="toggle" onClick={() => setShow(!show)}>
          <PanelLeft size={17} />
          History
        </button>
        <div className="messages" ref={scroll}>
          {!current && (
            <div className="empty">
              <img src={artwork("icarus")} alt="" />
              <h1>{site.heading}</h1>
            </div>
          )}
          {current?.messages.map((m, i) => (
            <div className="turn" key={i}>
              <div className="question">
                {m.file?.name && (
                  <strong>
                    {m.file.name}
                    <br />
                  </strong>
                )}
                {m.prompt}
              </div>
              <h4>
                <img src={artwork("icarus")} alt="" />
                {site.brand} · {m.model}
              </h4>
              {m.reply}
            </div>
          ))}
        </div>
        <Composer site={site} send={(m) => update(threads, m, id)} />
        <small>Demo responses · Saved in this browser</small>
      </main>
    </div>
  );
}
export function append(threads, message, id) {
  const previous = threads.find((t) => t.id === id);
  const next = {
    id: previous?.id || crypto.randomUUID(),
    messages: [
      ...(previous?.messages || []),
      {
        ...message,
        file: message.file ? { name: message.file.name } : null,
        reply: answer(message),
      },
    ],
  };
  return [next, ...threads.filter((t) => t !== previous)].slice(0, 30);
}
