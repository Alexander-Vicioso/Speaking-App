#!/bin/sh
# Fetches the Uhm filler-word detector into vendor/uhm. It has its own licence
# (https://license.desertant.com), so it is not stored in this repository.
set -e
cd "$(dirname "$0")"
V=7.1.1
T=$(mktemp -d)
for p in uhm core ant-web; do
  (cd "$T" && npm pack "@desert-ant-labs/$p@$V" >/dev/null 2>&1 && mkdir "$p" && tar xzf "desert-ant-labs-$p-$V.tgz" -C "$p" --strip-components=1)
done
rm -rf vendor/uhm && mkdir -p vendor/uhm/model/ant
mkdir vendor/uhm/uhm && cp "$T"/uhm/*.js "$T"/uhm/LICENSE.md vendor/uhm/uhm/ && rm vendor/uhm/uhm/node.js vendor/uhm/uhm/platform-node.js
mkdir vendor/uhm/core && cp -r "$T"/core/index.js "$T"/core/src "$T"/core/LICENSE.md vendor/uhm/core/
mkdir vendor/uhm/ant-web && cp -r "$T"/ant-web/index.js "$T"/ant-web/model.js "$T"/ant-web/src "$T"/ant-web/LICENSE.md vendor/uhm/ant-web/
for b in relaxed simd128; do
  mkdir -p "vendor/uhm/ant-web/builds/$b"
  cp "$T"/ant-web/builds/$b/*uhm* "$T"/ant-web/builds/$b/antpar* vendor/uhm/ant-web/builds/$b/ 2>/dev/null || true
done
cp "$T"/ant-web/builds/*.js vendor/uhm/ant-web/builds/
curl -fL "https://huggingface.co/desert-ant-labs/uhm/resolve/v1.2.1/ant/uhm.antk" -o vendor/uhm/model/ant/uhm.antk
rm -rf "$T"
