/* Hope Education — online code runner (student and teacher portals).

   window.hopeCodeRunner(container, { t }) builds the runner inside container.

   - Web (HTML, CSS, JavaScript) runs right here in the browser, in a sandboxed frame
     that can't see the portal or the signed-in session.
   - Every other language is sent to Wandbox (https://wandbox.org), a free public
     compile-and-run service, which returns the program's output. Code sent there
     leaves Hope Education's site, so the screen warns students not to put private
     information in it.
   - Each language's code is kept in this browser (localStorage) so work isn't lost.
   - The editor is CodeMirror 5 (syntax colours, line numbers), loaded only when the
     runner is first opened; if it can't load, a plain text box is used instead.

   Program output is shown with textContent only, never as HTML. */
(function () {
  "use strict";

  var WANDBOX = "https://wandbox.org/api";
  var CM = "https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/";
  var TIMEOUT_MS = 30000;

  /* id: { label, lang (Wandbox language name), prefer (compiler name test), mode (CodeMirror), modes (files), ext, code } */
  var LANGS = [
    ["web", "Web (HTML, CSS, JavaScript)", null, null, "htmlmixed", ["xml", "javascript", "css", "htmlmixed"],
      '<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: sans-serif; padding: 20px; }\n    h1 { color: #14294a; }\n    button { padding: 8px 16px; }\n  </style>\n</head>\n<body>\n  <h1>Hello, Hope!</h1>\n  <button id="btn">Click me</button>\n  <p id="out"></p>\n\n  <script>\n    let clicks = 0;\n    document.getElementById("btn").onclick = () => {\n      clicks++;\n      document.getElementById("out").textContent = "Clicked " + clicks + " times";\n      console.log("clicks:", clicks);\n    };\n  </script>\n</body>\n</html>\n'],
    ["python", "Python", "Python", /^cpython-3\.\d+\.\d+$/, "python", ["python"],
      'name = input("What is your name? ")\nprint("Hello,", name)\n\nfor i in range(1, 6):\n    print(i, "squared is", i * i)\n'],
    ["cpp", "C++", "C++", /^gcc-\d/, "text/x-c++src", ["clike"],
      '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    getline(cin, name);\n    cout << "Hello, " << name << "!" << endl;\n\n    for (int i = 1; i <= 5; i++) {\n        cout << i << " squared is " << i * i << endl;\n    }\n    return 0;\n}\n'],
    ["c", "C", "C", /^gcc-\d/, "text/x-csrc", ["clike"],
      '#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char name[100] = "friend";\n    if (fgets(name, sizeof name, stdin)) name[strcspn(name, "\\n")] = 0;\n    printf("Hello, %s!\\n", name);\n\n    for (int i = 1; i <= 5; i++) {\n        printf("%d squared is %d\\n", i, i * i);\n    }\n    return 0;\n}\n'],
    ["java", "Java", "Java", /^openjdk/, "text/x-java", ["clike"],
      'import java.util.Scanner;\n\nclass Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        String name = in.nextLine();\n        System.out.println("Hello, " + name + "!");\n\n        for (int i = 1; i <= 5; i++) {\n            System.out.println(i + " squared is " + (i * i));\n        }\n    }\n}\n'],
    ["javascript", "JavaScript (Node.js)", "JavaScript", /^nodejs/, "javascript", ["javascript"],
      'const input = require("fs").readFileSync(0, "utf8").trim();\nconsole.log(`Hello, ${input}!`);\n\nfor (let i = 1; i <= 5; i++) {\n  console.log(`${i} squared is ${i * i}`);\n}\n'],
    ["typescript", "TypeScript", "TypeScript", /^typescript/, "text/typescript", ["javascript"],
      'function square(n: number): number {\n  return n * n;\n}\n\nfor (let i = 1; i <= 5; i++) {\n  console.log(`${i} squared is ${square(i)}`);\n}\n'],
    ["csharp", "C#", "C#", /^mono/, "text/x-csharp", ["clike"],
      'using System;\n\nclass Program {\n    static void Main() {\n        string name = Console.ReadLine();\n        Console.WriteLine("Hello, " + name + "!");\n\n        for (int i = 1; i <= 5; i++) {\n            Console.WriteLine(i + " squared is " + (i * i));\n        }\n    }\n}\n'],
    ["pascal", "Pascal", "Pascal", /^fpc/, "pascal", ["pascal"],
      "program Hello;\nvar\n  name: string;\n  i: integer;\nbegin\n  readln(name);\n  writeln('Hello, ', name, '!');\n  for i := 1 to 5 do\n    writeln(i, ' squared is ', i * i);\nend.\n"],
    ["sql", "SQL (SQLite)", "SQL", /^sqlite/, "text/x-sql", ["sql"],
      "CREATE TABLE students (name TEXT, subject TEXT, grade TEXT);\n\nINSERT INTO students VALUES\n  ('Aung', 'Mathematics', 'A*'),\n  ('Mya', 'Physics', 'A'),\n  ('Zaw', 'Mathematics', 'B');\n\nSELECT name, grade FROM students\nWHERE subject = 'Mathematics'\nORDER BY grade;\n"],
    ["rust", "Rust", "Rust", /^rust-/, "rust", ["rust"],
      'use std::io;\n\nfn main() {\n    let mut name = String::new();\n    io::stdin().read_line(&mut name).unwrap();\n    println!("Hello, {}!", name.trim());\n\n    for i in 1..=5 {\n        println!("{} squared is {}", i, i * i);\n    }\n}\n'],
    ["php", "PHP", "PHP", /^php-/, "application/x-httpd-php", ["xml", "javascript", "css", "htmlmixed", "clike", "php"],
      '<?php\n$name = trim(fgets(STDIN));\necho "Hello, $name!\\n";\n\nfor ($i = 1; $i <= 5; $i++) {\n    echo "$i squared is " . ($i * $i) . "\\n";\n}\n'],
    ["ruby", "Ruby", "Ruby", /^ruby-/, "ruby", ["ruby"],
      'name = gets.to_s.strip\nputs "Hello, #{name}!"\n\n(1..5).each { |i| puts "#{i} squared is #{i * i}" }\n'],
    ["bash", "Bash", "Bash script", /^bash/, "shell", ["shell"],
      'read name\necho "Hello, $name!"\n\nfor i in 1 2 3 4 5; do\n  echo "$i squared is $((i * i))"\ndone\n'],
    ["lua", "Lua", "Lua", /^lua-/, "lua", ["lua"],
      'local name = io.read() or "friend"\nprint("Hello, " .. name .. "!")\n\nfor i = 1, 5 do\n  print(i .. " squared is " .. i * i)\nend\n'],
    ["r", "R", "R", /^r-/, "r", ["r"],
      'x <- c(4, 8, 15, 16, 23, 42)\ncat("Mean:", mean(x), "\\n")\ncat("Squares:", x^2, "\\n")\n'],
    ["haskell", "Haskell", "Haskell", /^ghc-/, "haskell", ["haskell"],
      'main :: IO ()\nmain = do\n  name <- getLine\n  putStrLn ("Hello, " ++ name ++ "!")\n  mapM_ (\\i -> putStrLn (show i ++ " squared is " ++ show (i * i))) [1..5]\n'],
    ["scala", "Scala", "Scala", /^scala-3\.3\./, "text/x-scala", ["clike"],
      '@main def hello(): Unit =\n  val name = scala.io.StdIn.readLine()\n  println(s"Hello, $name!")\n  for i <- 1 to 5 do println(s"$i squared is ${i * i}")\n'],
    ["perl", "Perl", "Perl", /^perl-/, "perl", ["perl"],
      'my $name = <STDIN> // "friend";\nchomp $name;\nprint "Hello, $name!\\n";\nprint "$_ squared is ", $_ * $_, "\\n" for 1..5;\n'],
    ["julia", "Julia", "Julia", /^julia-/, "julia", ["julia"],
      'name = readline()\nprintln("Hello, $(name)!")\nfor i in 1:5\n    println("$i squared is $(i^2)")\nend\n'],
    ["d", "D", "D", /^(dmd|ldc)-/, "d", ["d"],
      'import std.stdio;\n\nvoid main() {\n    foreach (i; 1 .. 6)\n        writeln(i, " squared is ", i * i);\n}\n'],
    ["nim", "Nim", "Nim", /^nim-/, null, [],
      'for i in 1..5:\n  echo i, " squared is ", i * i\n'],
    ["groovy", "Groovy", "Groovy", /^groovy-/, "groovy", ["groovy"],
      '(1..5).each { println "${it} squared is ${it * it}" }\n']
  ].map(function (a) {
    return { id: a[0], label: a[1], lang: a[2], prefer: a[3], mode: a[4], modes: a[5], code: a[6] };
  });
  var byId = {};
  LANGS.forEach(function (l) { byId[l.id] = l; });

  /* ---------- Small helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function store(key, value) {
    try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (e) { return null; }
    return null;
  }
  var loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  function loadCss(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href;
    document.head.appendChild(l);
  }
  function loadModes(names) {
    return names.reduce(function (p, m) {
      return p.then(function () { return loadScript(CM + "mode/" + m + "/" + m + ".min.js"); });
    }, Promise.resolve());
  }

  /* Wandbox's compiler list, fetched once: pick the newest stable compiler per language. */
  var compilersPromise = null;
  function compilerFor(lang) {
    if (!compilersPromise) {
      compilersPromise = fetch(WANDBOX + "/list.json").then(function (r) { return r.json(); })
        .catch(function (e) { compilersPromise = null; throw e; });
    }
    return compilersPromise.then(function (list) {
      var mine = list.filter(function (c) { return c.language === lang.lang; });
      var pick = mine.filter(function (c) { return lang.prefer.test(c.name) && !/head/.test(c.name); })[0] ||
                 mine.filter(function (c) { return !/head/.test(c.name); })[0] || mine[0];
      if (!pick) throw new Error("not available");
      return pick.name;
    });
  }

  /* ---------- The runner ---------- */
  window.hopeCodeRunner = function (container, opts) {
    var t = (opts && opts.t) || function (x) { return x; };
    var current = byId[store("hope-code-lang") || "python"] || byId.python;
    var cm = null;           // CodeMirror editor, once loaded
    var running = false;

    container.replaceChildren();
    container.classList.add("code-runner");
    container.setAttribute("data-no-translate", "");

    // Toolbar
    var bar = el("div", "code-bar");
    var sel = el("select", "code-lang");
    sel.setAttribute("aria-label", t("Language"));
    LANGS.forEach(function (l) {
      var o = el("option", null, l.label);
      o.value = l.id;
      sel.appendChild(o);
    });
    sel.value = current.id;
    var runBtn = el("button", "btn btn--gold btn--sm", "▶ " + t("Run"));
    runBtn.type = "button";
    runBtn.title = "Ctrl + Enter";
    var resetBtn = el("button", "btn btn--outline btn--sm", t("Start again"));
    resetBtn.type = "button";
    var copyBtn = el("button", "btn btn--outline btn--sm", t("Copy code"));
    copyBtn.type = "button";
    bar.appendChild(sel); bar.appendChild(runBtn); bar.appendChild(copyBtn); bar.appendChild(resetBtn);

    // Editor (plain text box until CodeMirror loads)
    var editWrap = el("div", "code-editor");
    var area = el("textarea", "code-plain");
    area.spellcheck = false;
    area.setAttribute("aria-label", t("Code"));
    area.setAttribute("autocapitalize", "off");
    area.setAttribute("autocomplete", "off");
    editWrap.appendChild(area);

    // Input and output
    var side = el("div", "code-side");
    var inLabel = el("label", "code-label", t("Input (what the program reads)"));
    var input = el("textarea", "code-input");
    input.rows = 3;
    input.spellcheck = false;
    var inId = "code-in-" + Math.random().toString(36).slice(2, 8);
    input.id = inId; inLabel.htmlFor = inId;
    var outLabel = el("span", "code-label", t("Output"));
    var status = el("span", "code-status");
    var outHead = el("div", "code-out-head");
    outHead.appendChild(outLabel); outHead.appendChild(status);
    var output = el("pre", "code-output");
    output.setAttribute("aria-live", "polite");
    var frame = el("iframe", "code-frame");
    frame.title = t("Web page preview");
    frame.setAttribute("sandbox", "allow-scripts allow-modals allow-forms");
    var inBox = el("div", "code-in-box");
    inBox.appendChild(inLabel); inBox.appendChild(input);
    side.appendChild(inBox); side.appendChild(outHead); side.appendChild(frame); side.appendChild(output);

    var note = el("p", "small-note code-note", t("Web pages run in your browser. Other languages are sent to wandbox.org, a free public service, to run — don't put passwords or private information in your code."));

    var body = el("div", "code-body");
    body.appendChild(editWrap); body.appendChild(side);
    container.appendChild(bar); container.appendChild(body); container.appendChild(note);

    /* Code kept per language in this browser */
    function getCode() { return cm ? cm.getValue() : area.value; }
    function setCode(v) { if (cm) cm.setValue(v); else area.value = v; }
    function save() { store("hope-code:" + current.id, getCode()); }
    function savedOrExample(l) { return store("hope-code:" + l.id) || l.code; }

    function showLang(l) {
      current = l;
      store("hope-code-lang", l.id);
      var web = l.id === "web";
      inBox.hidden = web;
      frame.hidden = !web;
      output.textContent = "";
      output.className = "code-output";
      status.textContent = "";
      setCode(savedOrExample(l));
      if (cm) {
        loadModes(l.modes).then(function () { cm.setOption("mode", l.mode); }).catch(function () { cm.setOption("mode", null); });
      }
      if (web) runWeb();
    }

    /* Web: the page runs in a sandboxed frame; console.log lines are shown under it. */
    var consoleShim = '<script>(function(){function s(k,a){try{parent.postMessage({hopeConsole:k,text:Array.prototype.map.call(a,function(x){' +
      'try{return typeof x==="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")},"*")}catch(e){}}' +
      '["log","info","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);o.apply(console,arguments)}});' +
      'window.onerror=function(m,u,l){s("error",[m+" (line "+l+")"])};})();<\/script>';
    function runWeb() {
      output.textContent = "";
      output.className = "code-output";
      status.textContent = t("Console");
      var code = getCode();
      // Put the console helper inside <head> so a <!DOCTYPE html> at the top still counts.
      frame.srcdoc = /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, function (m) { return m + consoleShim; })
                                               : consoleShim + code;
    }
    window.addEventListener("message", function (e) {
      if (e.source !== frame.contentWindow || !e.data || !e.data.hopeConsole) return;
      var line = el("span", e.data.hopeConsole === "error" ? "code-err" : e.data.hopeConsole === "warn" ? "code-warn" : null,
        String(e.data.text).slice(0, 2000) + "\n");
      output.appendChild(line);
    });

    /* Other languages: Wandbox */
    function prepare(l, code) {
      // Wandbox saves Java as prog.java, so a public top-level class can't be used.
      if (l.id === "java") return code.replace(/^(\s*)public\s+(final\s+)?class\s/m, "$1$2class ");
      return code;
    }
    function show(parts) {
      output.replaceChildren();
      output.className = "code-output";
      parts.forEach(function (p) { if (p[1]) output.appendChild(el("span", p[0], p[1].replace(/\n?$/, "\n"))); });
      if (!output.childNodes.length) output.appendChild(el("span", "code-muted", t("(no output)")));
    }

    function run() {
      save();
      if (current.id === "web") { runWeb(); return; }
      if (running) return;
      running = true;
      runBtn.disabled = true;
      status.textContent = t("Running…");
      output.replaceChildren(el("span", "code-muted", t("Running…")));
      var l = current, started = Date.now();
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
      compilerFor(l).then(function (compiler) {
        return fetch(WANDBOX + "/compile.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ compiler: compiler, code: prepare(l, getCode()), stdin: input.value }),
          signal: ctrl ? ctrl.signal : undefined
        });
      }).then(function (r) {
        return r.text().then(function (txt) {
          // The free service limits how often code can run; it answers "Too many requests".
          if (r.status === 429 || r.status >= 500 || /too many/i.test(txt.slice(0, 200))) throw new Error("busy");
          if (!r.ok) throw new Error("http " + r.status);
          try { return JSON.parse(txt); } catch (e) { throw new Error("http " + r.status); }
        });
      }).then(function (res) {
        // The service ran out of room for a moment (not a problem with the student's code).
        if (/OCI runtime error|Resource temporarily unavailable/.test((res.compiler_error || "") + (res.program_error || "")) && !res.program_output) throw new Error("busy");
        if (l !== current) return;
        var secs = ((Date.now() - started) / 1000).toFixed(1);
        var ok = String(res.status) === "0" && !res.signal;
        status.textContent = (ok ? t("Finished") : res.signal ? t("Stopped") + " (" + res.signal + ")" : t("Exit code") + " " + res.status) + " · " + secs + " s";
        show([
          ["code-err", res.compiler_error],
          [null, res.program_output],
          ["code-err", res.program_error]
        ]);
      }).catch(function (e) {
        if (l !== current) return;
        status.textContent = "";
        show([["code-err", e.name === "AbortError"
          ? t("The program took longer than 30 seconds and was stopped. Check for a loop that never ends, or a program waiting for input.")
          : e.message === "not available" ? t("This language is not available right now.")
          : e.message === "busy" ? t("The code service is busy. Wait a few seconds and press Run again.")
          : t("Could not reach the code service. Check your internet connection and try again.")]]);
      }).then(function () {
        clearTimeout(timer);
        running = false;
        runBtn.disabled = false;
      });
    }

    runBtn.addEventListener("click", run);
    sel.addEventListener("change", function () { save(); showLang(byId[sel.value]); });
    resetBtn.addEventListener("click", function () {
      if (!confirm(t("Replace your code with the example? Your current code for this language will be lost."))) return;
      store("hope-code:" + current.id, "");
      setCode(current.code);
      save();
      if (current.id === "web") runWeb();
    });
    copyBtn.addEventListener("click", function () {
      var done = function () { copyBtn.textContent = t("Copied"); setTimeout(function () { copyBtn.textContent = t("Copy code"); }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(getCode()).then(done, function () {});
    });

    // Plain text box: Tab inserts spaces, Ctrl+Enter runs
    area.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); return; }
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        var s = area.selectionStart;
        area.value = area.value.slice(0, s) + "    " + area.value.slice(area.selectionEnd);
        area.selectionStart = area.selectionEnd = s + 4;
      }
    });
    var saveTimer;
    area.addEventListener("input", function () { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); });
    input.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); } });

    showLang(current);

    // Load CodeMirror for colours and line numbers (the plain box keeps working if it can't load)
    loadCss(CM + "codemirror.min.css");
    loadScript(CM + "codemirror.min.js").then(function () {
      return loadModes(current.modes);
    }).then(function () {
      if (!window.CodeMirror || cm) return;
      var value = area.value;
      cm = window.CodeMirror.fromTextArea(area, {
        lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false, matchBrackets: true,
        mode: current.mode, viewportMargin: Infinity,
        extraKeys: {
          "Ctrl-Enter": run, "Cmd-Enter": run,
          Tab: function (c) { if (c.somethingSelected()) c.indentSelection("add"); else c.replaceSelection("    ", "end"); }
        }
      });
      cm.setValue(value);
      cm.on("change", function () { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); if (current.id === "web") { clearTimeout(webTimer); webTimer = setTimeout(runWeb, 800); } });
    }).catch(function () { /* plain text box */ });
    var webTimer;
    area.addEventListener("input", function () { if (current.id === "web") { clearTimeout(webTimer); webTimer = setTimeout(runWeb, 800); } });

    return {
      refresh: function () { if (cm) cm.refresh(); }
    };
  };
  // The language list (names, examples), e.g. for checking every example runs.
  window.hopeCodeRunner.languages = LANGS;
})();
