terraform {
  required_version = ">= 1.7, < 2.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "ap-southeast-1"
}

resource "aws_lightsail_instance" "app" {
  name              = "msf-swe"
  availability_zone = "ap-southeast-1a"
  blueprint_id      = "ubuntu_24_04"
  bundle_id         = var.bundle_id
  ip_address_type   = "ipv4"

  tags = {
    Project   = "msf-swe"
    ManagedBy = "Terraform"
  }
}

resource "aws_lightsail_static_ip" "app" {
  name = "msf-swe-static-ip"
}

resource "aws_lightsail_static_ip_attachment" "app" {
  static_ip_name = aws_lightsail_static_ip.app.name
  instance_name  = aws_lightsail_instance.app.name
}

resource "aws_lightsail_instance_public_ports" "app" {
  instance_name = aws_lightsail_instance.app.name

  port_info {
    from_port         = 22
    to_port           = 22
    protocol          = "tcp"
    cidrs             = []
    ipv6_cidrs        = []
    cidr_list_aliases = ["lightsail-connect"]
  }

  port_info {
    from_port         = 80
    to_port           = 80
    protocol          = "tcp"
    cidrs             = ["0.0.0.0/0"]
    ipv6_cidrs        = []
    cidr_list_aliases = []
  }

  port_info {
    from_port         = 443
    to_port           = 443
    protocol          = "tcp"
    cidrs             = ["0.0.0.0/0"]
    ipv6_cidrs        = []
    cidr_list_aliases = []
  }
}
