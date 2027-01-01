output "instance_name" {
  description = "Instance to select in the Lightsail console for browser SSH."
  value       = aws_lightsail_instance.app.name
}

output "public_ip" {
  description = "Attached static IPv4 address."
  value       = aws_lightsail_static_ip.app.ip_address
  depends_on  = [aws_lightsail_static_ip_attachment.app]
}

output "http_url" {
  description = "HTTP address to use after the web server and application are deployed."
  value       = "http://${aws_lightsail_static_ip.app.ip_address}"
  depends_on  = [aws_lightsail_static_ip_attachment.app]
}
