const query = (values) => new URLSearchParams(values).toString();
// Trang giáo trình có nút "Về bài học trong lớp" quay lại theo from + fl
export const bookUrl = (link, folderId, lesson) => `lesson/lesson.html?${query({ c: link.book, l: link.lesson, from: folderId, fl: lesson })}`;

export const openNotes = (folder, lesson = '') => window.LessonNotes.open({ folderId: folder?.id || 'general', folderTitle: folder?.name || 'Thư mục học tập', lessonName: lesson });
