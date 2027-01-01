mock_provider "aws" {}

run "restricted_ingress" {
  command = plan

  assert {
    condition = (
      length(aws_lightsail_instance_public_ports.app.port_info) == 3 &&
      alltrue([
        for rule in aws_lightsail_instance_public_ports.app.port_info :
        contains([22, 80, 443], rule.from_port) &&
        rule.from_port == rule.to_port &&
        rule.protocol == "tcp"
      ])
    )
    error_message = "Only TCP SSH, HTTP, and HTTPS may be exposed; application port 3000 must remain private."
  }

  assert {
    condition = alltrue([
      for rule in aws_lightsail_instance_public_ports.app.port_info :
      rule.from_port != 22 || (
        rule.cidr_list_aliases == toset(["lightsail-connect"]) &&
        length(rule.cidrs) == 0 &&
        length(rule.ipv6_cidrs) == 0
      )
    ])
    error_message = "SSH must allow only the Lightsail browser client, never public IPv4 or IPv6 ranges."
  }

  assert {
    condition = alltrue([
      for rule in aws_lightsail_instance_public_ports.app.port_info :
      rule.from_port == 22 || (
        rule.cidrs == toset(["0.0.0.0/0"]) &&
        length(rule.ipv6_cidrs) == 0 &&
        length(rule.cidr_list_aliases) == 0
      )
    ])
    error_message = "HTTP and HTTPS must remain publicly reachable over IPv4."
  }
}
