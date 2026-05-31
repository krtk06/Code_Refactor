import { forwardRef, useRef, useEffect, useImperativeHandle } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { java } from '@codemirror/lang-java'
import { cpp } from '@codemirror/lang-cpp'
import { rust } from '@codemirror/lang-rust'
import { sql } from '@codemirror/lang-sql'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import { indentWithTab } from '@codemirror/commands'

const LANG_MAP = {
  python,
  javascript,
  typescript: () => javascript({ typescript: true }),
  java,
  cpp,
  c: cpp,
  rust,
  go: javascript,
  sql,
  r: javascript,
  html,
  css,
  json,
  markdown,
  mongodb: json,
}

const darkTheme = EditorView.theme({
  '&': { backgroundColor: 'transparent', height: '100%' },
  '.cm-scroller': {
    fontFamily: '"JetBrains Mono", "Fira Code", "Consolas", monospace',
    fontSize: '14px',
    lineHeight: '1.6',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#52525b',
  },
  '.cm-activeLine': { backgroundColor: '#18181b' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#a1a1aa' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: '#27272a',
  },
})

const EditorPane = forwardRef(({ value, onChange, readOnly, language }, ref) => {
  const containerRef = useRef(null)
  const viewRef = useRef(null)

  useImperativeHandle(ref, () => ({
    append(text) {
      const view = viewRef.current
      if (!view) return
      view.dispatch({
        changes: { from: view.state.doc.length, insert: text },
      })
    },
    clear() {
      const view = viewRef.current
      if (!view) return
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: '' },
      })
    },
  }))

  useEffect(() => {
    if (!containerRef.current) return

    const langFn = LANG_MAP[language]
    const langExtension = langFn ? langFn() : javascript()

    const extensions = [
      basicSetup,
      oneDark,
      darkTheme,
      keymap.of([indentWithTab]),
      langExtension,
    ]

    if (readOnly) {
      extensions.push(EditorView.editable.of(false))
    } else if (onChange) {
      extensions.push(
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChange(update.state.doc.toString())
          }
        })
      )
    }

    const view = new EditorView({
      state: EditorState.create({
        doc: value || '',
        extensions,
      }),
      parent: containerRef.current,
    })

    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [language, readOnly])

  useEffect(() => {
    const view = viewRef.current
    if (!view || readOnly) return
    const current = view.state.doc.toString()
    if (value !== undefined && value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      })
    }
  }, [value, readOnly])

  return <div ref={containerRef} className="h-full w-full" />
})

export default EditorPane
