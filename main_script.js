export function toLocalDateString(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) {
        return '';
    }
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function calculateAge(birthdayString) {
    if (!birthdayString) return '--';
    try {
        const birthday = new Date(birthdayString);
        if (isNaN(birthday.getTime())) return '--';
        const today = new Date();
        let age = today.getFullYear() - birthday.getFullYear();
        const m = today.getMonth() - birthday.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthday.getDate())) {
            age--;
        }
        return age >= 0 ? age : '--';
    } catch (e) {
        return '--';
    }
}