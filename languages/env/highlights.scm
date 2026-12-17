; Capture names mirror the TextMate scopes in the official VS Code extension
; (dmno-dev/varlock packages/vscode-plugin/syntaxes/env-spec.tmLanguage.json)
; so themes colour .env.schema files the same way in Zed and VS Code.

; --- Comments -------------------------------------------------------------
(comment) @comment
(schema_comment_marker) @comment

; --- Decorators (`# @name`, `# @name=value`, `# @name(args)`) -------------
; VS Code: variable.annotation
(decorator
    "@" @attribute
    name: (decorator_name) @attribute)

; key=value option names inside decorator/resolver calls.
; VS Code: entity.other.attribute-name
(decorator_option
    name: (decorator_option_name) @property)

; Resolver calls in decorator and env values, e.g. `@type=enum(a, b)`,
; `SECRET=bwp('Shared', field='password')`.
; VS Code: variable.function
(resolver_call
    name: (resolver_name) @function)

; Unquoted decorator values (`boolean`, `port`, `ts`, `src/env.d.ts`, `$REF`).
; VS Code treats all of these as string.unquoted.
(decorator_identifier) @string
(decorator_unquoted) @string
(decorator_value
    (interpolated_variable) @string)

; --- Env items (`KEY=value`) ----------------------------------------------
; VS Code: entity.name.tag
(variable
    name: (identifier) @tag)

; Unquoted item values and URLs. VS Code: string.unquoted
(raw_value) @string
(url) @string

[
    (string_interpolated)
    (string_literal)
] @string

; `${REF}` / `$REF` / `$(cmd)` inside double-quoted values.
; VS Code: variable.function
(string_interpolated
    (interpolated_variable) @function)

(escape_sequence) @string.escape
(regex_literal) @string.regex

; --- Literals --------------------------------------------------------------
; VS Code: constant.language.boolean / constant.numeric
(bool) @boolean
(integer) @number

; --- Punctuation -----------------------------------------------------------
"=" @operator
"," @punctuation.delimiter

[
    "("
    ")"
] @punctuation.bracket
