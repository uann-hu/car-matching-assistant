#!/bin/zsh
cd -- "${0:A:h}"
port=8765
while /usr/sbin/lsof -iTCP:$port -sTCP:LISTEN -t >/dev/null 2>&1; do
  (( port++ ))
done
(sleep 1; open "http://127.0.0.1:$port/") &
print "网站正在启动。关闭此窗口或按 Control+C 可停止网站。"
python3 -m http.server "$port" --bind 127.0.0.1 --directory 网站-site
