const NEWLINE = /\r?\n/;

module.exports = grammar({
  name: "env",

  extras: ($) => [$.comment, /\s/],

  rules: {
    source_file: ($) => repeat(choice($.schema_comment, $.comment, $.variable)),

    comment: ($) =>
      token(choice(
        "#",
        seq("#", /[ \t]*[^@\s\r\n][^\r\n]*/),
      )),

    schema_comment: ($) =>
      seq(
        $.schema_comment_marker,
        // A bare `#` can lex as this marker rather than the comment extra.
        // Accept it on its own so parsing does not search subsequent lines
        // for a missing decorator and lose their assignment highlighting.
        repeat($.decorator),
      ),

    schema_comment_marker: ($) => "#",

    decorator: ($) =>
      seq(
        "@",
        field("name", $.decorator_name),
        optional(choice(
          seq("=", field("value", $.decorator_value)),
          $.decorator_call,
        )),
      ),

    decorator_call: ($) =>
      seq("(", optional($.decorator_arguments), ")"),

    decorator_arguments: ($) =>
      seq($.decorator_argument, repeat(seq(",", $.decorator_argument))),

    decorator_argument: ($) =>
      choice($.decorator_option, $.decorator_value),

    decorator_option: ($) =>
      seq(field("name", $.decorator_option_name), "=", field("value", $.decorator_value)),

    decorator_value: ($) =>
      choice(
        $.resolver_call,
        $.string_interpolated,
        $.string_literal,
        $.regex_literal,
        $.interpolated_variable,
        $.bool,
        $.integer,
        $.decorator_identifier,
        $.decorator_unquoted,
      ),

    resolver_call: ($) =>
      seq(field("name", $.resolver_name), "(", optional($.decorator_arguments), ")"),

    decorator_name: ($) => /[A-Za-z][0-9a-zA-Z_-]*/,

    decorator_option_name: ($) => /[A-Za-z][0-9a-zA-Z_-]*/,

    decorator_identifier: ($) => /[A-Za-z][0-9a-zA-Z_-]*/,

    resolver_name: ($) => /[A-Za-z][0-9a-zA-Z_-]*/,

    variable: ($) =>
      seq(field("name", $.identifier), "=", optional(field("value", $.value))),

    interpolated_variable: ($) =>
      choice(
        seq("$", $.identifier),
        seq("${", $.identifier, "}"),
        seq("${", $.identifier, ":-", $.identifier, "}"),
        seq("$(", $.shell_command, ")"),
      ),

    shell_command: ($) => /[^$()]+/,

    identifier: ($) => /[A-Z_][0-9a-zA-Z_]*/,

    value: ($) =>
      choice(
        alias($._item_resolver_call, $.resolver_call),
        alias($._item_identifier, $.raw_value),
        $.string_interpolated,
        $.string_literal,
        $.url,
        $.bool,
        // Immediate like raw_value so an all-digit value (`5432`) ties with it
        // and wins by rule order, instead of losing to the immediate raw_value.
        alias(token.immediate(/[ \t]*\d+/), $.integer),
        $.raw_value,
      ),

    // Share the initial token with bare identifier values so the following `(`
    // decides whether this is a call. Immediate keeps an empty assignment from
    // consuming the next line; horizontal whitespace after `=` is still valid.
    _item_resolver_call: ($) =>
      seq(
        field("name", alias($._item_identifier, $.resolver_name)),
        "(", optional($.decorator_arguments), ")",
      ),

    _item_identifier: ($) => token.immediate(/[ \t]*[A-Za-z][0-9a-zA-Z_-]*/),

    bool: ($) => choice("true", "false"),

    integer: ($) => /\d+/,

    string_interpolated: ($) =>
      seq('"', repeat(choice($._interpolated_content, $.escape_sequence)), '"'),

    _interpolated_content: ($) => choice(/[^"$\\]+/, $.interpolated_variable),

    string_literal: ($) =>
      seq("'", repeat(choice(/[^'\\]+/, $.escape_sequence)), "'"),

    escape_sequence: ($) => token(seq("\\", /[nrtfb"'\$\\]/)),

    url: ($) =>
      token(
        seq(
          /https?:\/\//,
          /[a-zA-Z0-9.-]+/,
          optional(seq(":", /\d+/)),
          optional(seq("/", /[^\s#]*/)),
          optional(seq("#", /[^\s]*/)),
        ),
      ),

    regex_literal: ($) =>
      token(seq("/", repeat(choice(/[^/\\\n]+/, /\\./)), "/", /[dgimsuvy]*/)),

    // Unquoted item value: everything after `=` up to a `#` comment or end of
    // line, without trailing whitespace. `=` is allowed (e.g. `?sslmode=require`).
    // Immediate, so an empty `KEY=` can't swallow the next line once the newline
    // is skipped as whitespace. Default precedence, so the longest match wins:
    // `111111a1-2222` stays one value instead of `integer` + error, while exact
    // ties (`5432`, `true`, a bare URL) still go to the earlier-defined tokens.
    // A leading identifier followed by `(` belongs to a resolver call instead.
    // Other punctuation (URLs, paths, UUIDs, or parentheses later in prose)
    // continues to belong to the full unquoted value.
    raw_value: ($) => token.immediate(/[ \t]*([A-Za-z][0-9a-zA-Z_-]*(([ \t]+[^(\s#]|[^0-9a-zA-Z_(\s#])([^\r\n#]*[^\s#])?)?|[^A-Za-z\s#"']([^\r\n#]*[^\s#])?)/),

    // Unquoted decorator values that aren't plain identifiers, e.g. paths
    // (`src/env.d.ts`), dotted names or URLs. Kept last with default
    // precedence: the longest match wins, and on equal-length ties the
    // earlier-defined identifier/integer/regex tokens win.
    decorator_unquoted: ($) => /[^\s,()#"'$=@]+/,
  },
});
