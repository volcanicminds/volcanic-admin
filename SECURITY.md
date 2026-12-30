# Security policy

Security fixes go into version 5.x.

The server decides who reads and changes what: a button this console hides, or a screen it does not draw, is
no protection. A route that answers someone who should be refused is a problem of `@volcanicminds/backend` or
of the project's own routes.

## Reporting a vulnerability

Write to [developers@volcanicminds.com](mailto:developers@volcanicminds.com). Please do not open a public issue:
it tells everyone before there is a fix.

What helps us:

- the versions of `@volcanicminds/admin`, `@volcanicminds/backend`, Node.js and the browser;
- the screen, the part of the manifest that draws it, and the request it sends when that is where the problem
  shows, with no session cookie, token, password or one-time code;
- the steps that show the problem, with invented data;
- what someone could do with it, and what they need to have first (nothing, an account, a role, a link the
  victim opens).

A problem of the server belongs to its own repository; if you cannot tell, write anyway.
