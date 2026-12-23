export type Snapshot = {
  id: string;
  revision: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  status: string;
  featured_media_id: string | null;
  template_slug: string;
};
export type MediaItem = { id: string; name: string; url: string; alt_text: string; mime_type: string };
export interface HomeRepository {
  entry(): Promise<{ revision: number; content: string } | null>;
  mediaId(src: string): Promise<{ id: string } | null>;
  library(): Promise<MediaItem[]>;
  image(id: string): Promise<{ url: string; mime_type: string } | null>;
  edit<T>(
    actor: string,
    transform: (prior: Snapshot | undefined) => { content: string; value: T },
  ): Promise<{ revision: number; value: T }>;
}
