namespace systembackend.DTOs
{
    public class UpdateBasePriceRequest
    {
        public decimal DefaultBasePrice { get; set; }
    }

    public class UpdateDiscountsRequest
    {
        public List<DiscountChange> Items { get; set; } = new();
    }

    public class DiscountChange
    {
        public int Id { get; set; }
        public decimal DiscountPercent { get; set; }
    }
}