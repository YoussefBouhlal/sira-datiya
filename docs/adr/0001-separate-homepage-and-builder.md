# Separate the public Homepage from the Builder

Reserve `/` for the English Homepage, with `/fr/` and `/ar/` as its language equivalents, so visitors can understand Siravuno and browse template samples without starting the editor. Move direct editing to `/builder/` on the same origin and keep the browser storage keys and draft format unchanged; the distinct URL preserves a direct path for returning users without the Homepage reading their draft. Retire the old `/en/` overview and do not redirect legacy root template URLs; public template actions now link straight to the Builder.
