import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Box, Container, Typography, Paper, Stack, Button, CircularProgress } from '@mui/material';
import { fetchArchives, fetchPostsPage, type ArchiveMonth } from '@/api/posts';
import { PostList } from '@/components/Post/PostList';
import type { Post } from '@/types';

export function ArchivePage() {
  const { month } = useParams<{ month?: string }>();
  const [archives, setArchives] = useState<ArchiveMonth[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      const items = await fetchArchives();
      let resultPosts: Post[] = [];
      let resultTotal = 0;
      if (month && /^\\d{4}-\\d{2}$/.test(month)) {
        let page = 1;
        while (true) {
          const result = await fetchPostsPage({ month, page, limit: 50 });
          resultPosts = resultPosts.concat(result.list);
          resultTotal = result.total;
          if (resultPosts.length >= result.total || result.list.length < 50) break;
          page += 1;
        }
      }
      if (!active) return;
      setArchives(items);
      setPosts(resultPosts);
      setTotal(resultTotal);
      setLoading(false);
    };
    load().catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [month]);

  const formatMonth = (value: string) => {
    const [year, m] = value.split('-');
    return `${year}年${Number(m)}月`;
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 }, minHeight: '60vh' }}>
      <Typography variant="h4" fontWeight={800} sx={{ mb: 1 }}>文章存档</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>按月份浏览博客文章</Typography>
      {month ? (
        <>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
            <Typography variant="h5" fontWeight={700}>{formatMonth(month)} · {total} 篇</Typography>
            <Button component={Link} to="/archive">返回全部存档</Button>
          </Stack>
          {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : <PostList posts={posts} />}
        </>
      ) : (
        loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> :
        <Stack spacing={1.5}>
          {archives.map((item) => (
            <Paper key={item.month} component={Link} to={`/archive/${item.month}`} variant="outlined"
              sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', color: 'inherit', borderRadius: 2, '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' } }}>
              <Typography fontWeight={700}>{formatMonth(item.month)}</Typography>
              <Typography color="primary.main" fontWeight={700}>{item.count} 篇文章</Typography>
            </Paper>
          ))}
          {archives.length === 0 && <Typography color="text.secondary">暂无已发布文章存档</Typography>}
        </Stack>
      )}
    </Container>
  );
}
