package com.restaurantqr.platform.modules.order.controller;

import com.restaurantqr.platform.common.ApiResponse;
import com.restaurantqr.platform.modules.order.dto.OrderRequest;
import com.restaurantqr.platform.modules.order.dto.OrderResponse;
import com.restaurantqr.platform.modules.order.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/public/orders")
@RequiredArgsConstructor
public class PublicOrderController {

    private final OrderService orderService;

    @PostMapping
    public ResponseEntity<ApiResponse<OrderResponse>> placeOrder(
            @Valid @RequestBody OrderRequest request) {
        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(ApiResponse.success("Order placed successfully",
                orderService.placeOrder(request)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<OrderResponse>>> getHistory(
            @RequestParam String phone,
            @RequestParam String restaurantSlug) {
        return ResponseEntity.ok(
            ApiResponse.success(orderService.getOrderHistory(phone, restaurantSlug)));
    }
}
