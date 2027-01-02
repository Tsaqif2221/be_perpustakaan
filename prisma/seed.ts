import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const dummyPath = path.resolve(
    __dirname,
    '../../fe_perpustakaan/src/data/dummyData.json',
  );

  if (!fs.existsSync(dummyPath)) {
    throw new Error(`File dummyData.json tidak ditemukan di: ${dummyPath}`);
  }

  const raw = fs.readFileSync(dummyPath, 'utf-8');
  const dummyData = JSON.parse(raw);

  console.log('Mulai seeding database perpustakaan...');

  for (const user of dummyData.initialUsers) {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        nama: user.nama,
        email: user.email,
        role: user.role,
        avatarInitials: user.avatarInitials,
        genres: user.genres ?? [],
      },
      create: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        password: hashedPassword,
        role: user.role,
        avatarInitials: user.avatarInitials,
        genres: user.genres ?? [],
      },
    });
  }
  console.log(`✓ ${dummyData.initialUsers.length} user berhasil di-seed.`);

  for (const book of dummyData.initialBooks) {
    await prisma.book.upsert({
      where: { id: book.id },
      update: {
        kode: book.kode,
        judul: book.judul,
        penulis: book.penulis,
        tahun: book.tahun,
        kategori: book.kategori,
        rak: book.rak,
        stok_total: book.stok_total,
        stok_tersedia: book.stok_tersedia,
        cover_color: book.cover_color,
        halaman: book.halaman,
        bahasa: book.bahasa,
        rating: book.rating ?? 0,
        status: book.status,
        sinopsis: book.sinopsis,
      },
      create: {
        id: book.id,
        kode: book.kode,
        judul: book.judul,
        penulis: book.penulis,
        tahun: book.tahun,
        kategori: book.kategori,
        rak: book.rak,
        stok_total: book.stok_total,
        stok_tersedia: book.stok_tersedia,
        cover_color: book.cover_color,
        halaman: book.halaman,
        bahasa: book.bahasa,
        rating: book.rating ?? 0,
        review_count: 0,
        status: book.status,
        sinopsis: book.sinopsis,
      },
    });
  }
  console.log(`✓ ${dummyData.initialBooks.length} buku berhasil di-seed.`);

  for (const loan of dummyData.initialLoans) {
    await prisma.loan.upsert({
      where: { id: loan.id },
      update: {
        user_id: loan.user_id,
        book_id: loan.book_id,
        tgl_pinjam: loan.tgl_pinjam,
        batas_kembali: loan.batas_kembali,
        tgl_kembali: loan.tgl_kembali ?? '',
        status: loan.status,
        denda: loan.denda ?? 0,
        sudahDiperpanjang: loan.sudahDiperpanjang ?? false,
      },
      create: {
        id: loan.id,
        user_id: loan.user_id,
        book_id: loan.book_id,
        tgl_pinjam: loan.tgl_pinjam,
        batas_kembali: loan.batas_kembali,
        tgl_kembali: loan.tgl_kembali ?? '',
        status: loan.status,
        denda: loan.denda ?? 0,
        sudahDiperpanjang: loan.sudahDiperpanjang ?? false,
      },
    });
  }
  console.log(`✓ ${dummyData.initialLoans.length} peminjaman berhasil di-seed.`);

  const extraSeedReviews = [
    {
      id: 5,
      user_id: 'U2',
      book_id: 2,
      peminjaman_id: 'PJ-1002',
      rating: 5,
      komentar:
        'Penjelasan normalisasi basis data dan SQL-nya sangat terstruktur dan mudah dipraktikkan.',
      tanggal: '5 hari yang lalu',
    },
    {
      id: 6,
      user_id: 'U1',
      book_id: 4,
      peminjaman_id: null,
      rating: 5,
      komentar:
        'Wawasan sejarah maritim dan navigasi pelaut nusantara yang sangat menarik.',
      tanggal: '4 hari yang lalu',
    },
  ];

  const allSeedReviews = [...dummyData.initialReviews, ...extraSeedReviews];
  for (const review of allSeedReviews) {
    await prisma.review.upsert({
      where: { id: review.id },
      update: {
        user_id: review.user_id,
        book_id: review.book_id,
        peminjaman_id: review.peminjaman_id ?? null,
        rating: review.rating,
        komentar: review.komentar,
        tanggal: review.tanggal,
      },
      create: {
        id: review.id,
        user_id: review.user_id,
        book_id: review.book_id,
        peminjaman_id: review.peminjaman_id ?? null,
        rating: review.rating,
        komentar: review.komentar,
        tanggal: review.tanggal,
      },
    });
  }
  console.log(`✓ ${allSeedReviews.length} ulasan berhasil di-seed.`);

  const allBooks = await prisma.book.findMany({ select: { id: true } });
  for (const b of allBooks) {
    const agg = await prisma.review.aggregate({
      where: { book_id: b.id },
      _avg: { rating: true },
      _count: { _all: true },
    });
    const count = agg._count._all;
    const avg =
      count > 0 && agg._avg.rating !== null
        ? Math.round(agg._avg.rating * 10) / 10
        : 0;
    await prisma.book.update({
      where: { id: b.id },
      data: {
        rating: avg,
        review_count: count,
      },
    });
  }
  console.log('✓ Rating rata-rata dan jumlah ulasan buku disinkronkan.');

  for (const ev of dummyData.initialEvents) {
    await prisma.event.upsert({
      where: { id: ev.id },
      update: {
        kode: ev.kode,
        judul: ev.judul,
        pembicara: ev.pembicara,
        tanggal: ev.tanggal,
        waktu: ev.waktu,
        lokasi: ev.lokasi,
        kategori: ev.kategori,
        kuota: ev.kuota,
        terdaftar: ev.terdaftar,
        peserta: ev.peserta ?? [],
        status: ev.status,
        deskripsi: ev.deskripsi,
        deskripsiSingkat: ev.deskripsiSingkat,
        cover_color: ev.cover_color,
      },
      create: {
        id: ev.id,
        kode: ev.kode,
        judul: ev.judul,
        pembicara: ev.pembicara,
        tanggal: ev.tanggal,
        waktu: ev.waktu,
        lokasi: ev.lokasi,
        kategori: ev.kategori,
        kuota: ev.kuota,
        terdaftar: ev.terdaftar,
        peserta: ev.peserta ?? [],
        status: ev.status,
        deskripsi: ev.deskripsi,
        deskripsiSingkat: ev.deskripsiSingkat,
        cover_color: ev.cover_color,
      },
    });
  }
  console.log(`✓ ${dummyData.initialEvents.length} event berhasil di-seed.`);

  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Book"', 'id'), COALESCE((SELECT MAX(id) FROM "Book"), 1), true);`,
  );
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Review"', 'id'), COALESCE((SELECT MAX(id) FROM "Review"), 1), true);`,
  );
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Event"', 'id'), COALESCE((SELECT MAX(id) FROM "Event"), 1), true);`,
  );

  console.log('Seeding selesai!');
}

main()
  .catch((e) => {
    console.error('Error saat seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
