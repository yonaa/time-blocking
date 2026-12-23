#!/bin/sh
# Builds the single-file prototype index.html from src parts (fonts are embedded base64 woff2)
cd "$(dirname "$0")/src" && { cat a_head.html fonts.css; echo '</style>'; cat b_data.js c_views.js d_ctrl.js; } > ../demo/index.html && wc -c ../demo/index.html
