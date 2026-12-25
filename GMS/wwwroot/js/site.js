// GitStudio .NET 9 MVC client-side interactions
document.addEventListener('DOMContentLoaded', () => {
    // Auto-dismiss alert banners after 6 seconds
    const alerts = document.querySelectorAll('.alert-banner');
    alerts.forEach(alert => {
        setTimeout(() => {
            alert.style.opacity = '0';
            setTimeout(() => alert.remove(), 300);
        }, 6000);
    });
});
