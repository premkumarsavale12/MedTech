import Swal from 'sweetalert2';

const swal = Swal.mixin({
  confirmButtonColor: '#2563eb',
  cancelButtonColor: '#64748b',
  background: '#ffffff',
  color: '#111827',
  reverseButtons: true,
  customClass: {
    popup: 'rounded-2xl shadow-xl',
    title: 'text-base font-bold',
    confirmButton: 'rounded-lg px-4 py-2 font-semibold',
    cancelButton: 'rounded-lg px-4 py-2 font-semibold',
  },
  buttonsStyling: true,
});

export const showSuccess = (title, text = '') =>
  swal.fire({
    icon: 'success',
    title,
    text,
    timer: 2200,
    showConfirmButton: false,
    toast: false,
  });

export const showError = (title, text = '') =>
  swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonText: 'OK',
  });

export const showWarning = (title, text = '', confirmText = 'Continue') =>
  swal.fire({
    icon: 'warning',
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
  });

export const showConfirm = async ({ title, text, confirmButtonText = 'Yes, continue' } = {}) => {
  const result = await swal.fire({
    icon: 'question',
    title: title || 'Are you sure?',
    text: text || 'This action cannot be undone.',
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Cancel',
  });

  return result.isConfirmed;
};

export default swal;
