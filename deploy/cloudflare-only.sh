#!/bin/bash
# Menolak kiriman ke port 80 dan 443 yang tidak lewat Cloudflare. Ditulis di
# DOCKER-USER, karena port yang dibuka Docker melewati aturan UFW
set -euo pipefail

interface=$(ip route show default | awk '{ print $5; exit }')
# Alamatnya hanya ditulis di Caddyfile
ranges=$(sed -n 's/.*trusted_proxies static //p' "$(dirname "$0")/Caddyfile" | tr ' ' '\n' | grep -v :)
test -n "$interface"
test "$(wc -l <<< "$ranges")" -ge 10

web="-A DOCKER-USER -i $interface -p tcp -m multiport --dports 80,443"
# Isinya diganti sekaligus, jadi tidak pernah ada aturan yang baru separuh
iptables-restore --noflush << RULES
*filter
:DOCKER-USER - [0:0]
$(sed "s|.*|$web -s & -j RETURN|" <<< "$ranges")
$web -j DROP
COMMIT
RULES
